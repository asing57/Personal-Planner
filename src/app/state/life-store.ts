import { computed, inject, Injectable } from '@angular/core';
import { addDays, IsoDate } from '../core/dates/dates';
import { anyFood, FoodChoices } from '../core/food/food';
import { DayPlan, lastCoffee, mealTimes } from '../core/life/day-plan';
import { dueAgain, nextBirthday } from '../core/life/dates';
import { aisleFor } from '../core/life/shopping';
import { LifeData, Meal, MealSlot, ShoppingItem } from '../data/life';
import { PlannerStore } from './planner-store';

/** Lists of things with an id, which can be added, changed and removed in the same way. */
export type LifeKind = Exclude<
  keyof LifeData,
  'amounts' | 'meals' | 'holdings' | 'moves' | 'buckets' | 'routine' | 'food'
>;
export type LifeItem<K extends LifeKind = LifeKind> = LifeData[K][number];

export const TARGETS = { water: 8, steps: 8000, sleep: 450 };
/** The database keeps the same limit. */
const MOST = 1_000_000;

/**
 * The sections about daily life: health, meals, home, people, notes and library.
 * They are part of the plan, so PlannerStore saves them together with everything else.
 */
@Injectable({ providedIn: 'root' })
export class LifeStore {
  private readonly planner = inject(PlannerStore);
  private readonly data = this.planner.life;

  readonly workouts = computed(() =>
    [...this.data().workouts].sort((a, b) => b.date.localeCompare(a.date)),
  );
  readonly shopping = computed(() => this.data().shopping);
  readonly notes = computed(() =>
    [...this.data().notes].sort((a, b) => Number(b.pinned) - Number(a.pinned)),
  );
  readonly shelf = computed(() => this.data().shelf);
  readonly chores = computed(() =>
    this.data()
      .chores.map((chore) => ({
        ...chore,
        due: dueAgain(chore.last, chore.every, this.planner.today()),
        doneToday: chore.last === this.planner.today(),
      }))
      .sort((a, b) => a.due.localeCompare(b.due)),
  );
  readonly choresToday = computed(() =>
    this.chores().filter((chore) => chore.due <= this.planner.today() || chore.doneToday),
  );
  readonly renewals = computed(() =>
    [...this.data().renewals].sort((a, b) => a.date.localeCompare(b.date)),
  );
  readonly people = computed(() => {
    const today = this.planner.today();
    return this.data().people.map((person) => ({
      ...person,
      nextBirthday: person.birthday ? nextBirthday(person.birthday, today) : null,
      callBy: person.every ? dueAgain(person.last, person.every, today) : null,
    }));
  });
  readonly birthdays = computed(() =>
    this.people()
      .filter((person) => person.nextBirthday)
      .sort((a, b) => a.nextBirthday!.localeCompare(b.nextBirthday!)),
  );
  readonly toCall = computed(() =>
    this.people()
      .filter((person) => person.callBy && person.callBy <= this.planner.today())
      .sort((a, b) => a.callBy!.localeCompare(b.callBy!)),
  );

  /** The usual day, when the person has written it down, and the meal times that fit it. */
  readonly dayPlan = computed(() => this.data().routine[0] ?? null);
  readonly mealTimes = computed(() => {
    const plan = this.dayPlan();
    return plan && mealTimes(plan);
  });
  readonly lastCoffee = computed(() => {
    const plan = this.dayPlan();
    return plan && lastCoffee(plan);
  });
  readonly food = computed(() => this.data().food[0] ?? anyFood());

  amount(key: string, date = this.planner.today()): number {
    return this.data().amounts.find((item) => item.key === key && item.date === date)?.value ?? 0;
  }

  /** The last seven days, oldest first. */
  lastWeek(key: string): { date: IsoDate; value: number }[] {
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(this.planner.today(), index - 6);
      return { date, value: this.amount(key, date) };
    });
  }

  setAmount(key: string, value: number): void {
    const date = this.planner.today();
    const next = Math.min(MOST, Math.max(0, Math.round(value)));
    if (next === this.amount(key)) return;
    const saved = this.edit((data) => ({
      ...data,
      amounts: [
        ...data.amounts.filter((item) => item.key !== key || item.date !== date),
        { key, date, value: next },
      ],
    }));
    if (saved) this.planner.settleHabit(key, next);
  }

  meal(date: IsoDate, slot: MealSlot): string {
    return this.data().meals.find((meal) => meal.date === date && meal.slot === slot)?.text ?? '';
  }

  setMeal(date: IsoDate, slot: MealSlot, text: string): void {
    const trimmed = text.trim();
    if (trimmed === this.meal(date, slot)) return;
    this.edit((data) => ({
      ...data,
      meals: [
        ...data.meals.filter((meal) => meal.date !== date || meal.slot !== slot),
        ...(trimmed ? [{ date, slot, text: trimmed }] : []),
      ],
    }));
  }

  saveDay(plan: DayPlan): boolean {
    return this.edit((data) => ({ ...data, routine: [plan] }), 'Your day is saved');
  }

  clearDay(): void {
    const before = this.data().routine;
    this.edit(
      (data) => ({ ...data, routine: [] }),
      'Your day is removed',
      () => this.edit((data) => ({ ...data, routine: before })),
    );
  }

  saveFood(food: FoodChoices): boolean {
    // Nothing chosen is nothing stored.
    const none = food.diet === 'Anything' && !food.avoid.length;
    return this.edit((data) => ({ ...data, food: none ? [] : [food] }));
  }

  /** Puts meals on the menu, and what they need on the shopping list, as one step with one undo. */
  addToMenu(meals: Meal[], buy: string[], message: string): boolean {
    const at = ({ date, slot }: Meal) => `${date} ${slot}`;
    const places = new Set(meals.map(at));
    const replaced = this.data().meals.filter((meal) => places.has(at(meal)));
    const items = this.newItems(buy);
    const ids = new Set(items.map(({ id }) => id));
    return this.edit(
      (data) => ({
        ...data,
        meals: [...data.meals.filter((meal) => !places.has(at(meal))), ...meals],
        shopping: [...data.shopping, ...items],
      }),
      message,
      () =>
        this.edit((data) => ({
          ...data,
          meals: [...data.meals.filter((meal) => !places.has(at(meal))), ...replaced],
          shopping: data.shopping.filter(({ id }) => !ids.has(id)),
        })),
    );
  }

  /** Things already on the list and not bought yet are not written twice. */
  addToShopping(titles: string[]): boolean {
    const items = this.newItems(titles);
    const ids = new Set(items.map(({ id }) => id));
    if (!items.length) {
      this.planner.notice.set({ text: 'All of it is on your shopping list already' });
      return true;
    }
    return this.edit(
      (data) => ({ ...data, shopping: [...data.shopping, ...items] }),
      `${items.length} ${items.length === 1 ? 'thing' : 'things'} added to your shopping list`,
      () =>
        this.edit((data) => ({
          ...data,
          shopping: data.shopping.filter(({ id }) => !ids.has(id)),
        })),
    );
  }

  private newItems(titles: string[]): ShoppingItem[] {
    // "Tomatoes, 1 kg" counts as tomatoes.
    const name = (title: string) => title.split(',')[0].trim().toLowerCase();
    const have = new Set(
      this.data()
        .shopping.filter(({ done }) => !done)
        .map(({ title }) => name(title)),
    );
    return [...new Set(titles)]
      .filter((title) => !have.has(name(title)))
      .map((title) => ({ id: crypto.randomUUID(), title, aisle: aisleFor(title), done: false }));
  }

  find<K extends LifeKind>(kind: K, id: string): LifeItem<K> | undefined {
    return (this.data()[kind] as LifeItem<K>[]).find((item) => item.id === id);
  }

  /** Adds an item, or changes the one with the same id. */
  save<K extends LifeKind>(kind: K, item: LifeItem<K>, message?: string): boolean {
    return this.edit((data) => {
      const items = data[kind] as LifeItem[];
      const exists = items.some(({ id }) => id === item.id);
      return {
        ...data,
        [kind]: exists ? items.map((old) => (old.id === item.id ? item : old)) : [...items, item],
      };
    }, message);
  }

  patch<K extends LifeKind>(kind: K, id: string, change: Partial<LifeItem<K>>): void {
    const item = this.find(kind, id);
    if (item) this.save(kind, { ...item, ...change });
  }

  remove(kind: LifeKind, id: string, label: string): void {
    const items = this.data()[kind] as LifeItem[];
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) return;
    this.edit(
      (data) => ({ ...data, [kind]: (data[kind] as LifeItem[]).filter((item) => item.id !== id) }),
      `Removed “${label}”`,
      () =>
        this.edit((data) => {
          const restored = [...(data[kind] as LifeItem[])];
          restored.splice(index, 0, items[index]);
          return { ...data, [kind]: restored };
        }),
    );
  }

  /** Done today, or back to how it was when ticked by mistake. */
  toggleChore(id: string): void {
    const chore = this.find('chores', id);
    if (!chore) return;
    const today = this.planner.today();
    const undone = chore.last === today;
    this.patch('chores', id, { last: undone ? addDays(today, -chore.every) : today });
  }

  spokeTo(id: string): void {
    const person = this.find('people', id);
    if (!person) return;
    this.edit(
      (data) => ({
        ...data,
        people: data.people.map((item) =>
          item.id === id ? { ...item, last: this.planner.today() } : item,
        ),
      }),
      `Marked: you spoke to ${person.name} today`,
      () => this.patch('people', id, { last: person.last }),
    );
  }

  clearBought(): void {
    const bought = this.shopping().filter((item) => item.done);
    this.edit(
      (data) => ({ ...data, shopping: data.shopping.filter((item) => !item.done) }),
      `${bought.length} bought ${bought.length === 1 ? 'item' : 'items'} cleared`,
      () => this.edit((data) => ({ ...data, shopping: [...data.shopping, ...bought] })),
    );
  }

  private edit(change: (data: LifeData) => LifeData, message?: string, undo?: () => void): boolean {
    return this.planner.changeLife(change, message, undo);
  }
}
