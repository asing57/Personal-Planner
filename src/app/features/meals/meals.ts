import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { addDays, startOfWeek } from '../../core/dates/dates';
import { aisleFor } from '../../core/life/shopping';
import { AISLES, MEAL_SLOTS } from '../../data/life';
import { LifeStore } from '../../state/life-store';
import { PlannerStore } from '../../state/planner-store';
import { EditButton } from '../../ui/edit-button';
import { MealsHead } from '../../ui/meals-head';
import { DayPipe, TimePipe } from '../../ui/pipes';
import { FillMenu } from './fill-menu';

const LOOKS = [
  { slot: MEAL_SLOTS[0], hue: 82 },
  { slot: MEAL_SLOTS[1], hue: 38 },
  { slot: MEAL_SLOTS[2], hue: 158 },
  { slot: MEAL_SLOTS[3], hue: 300 },
];

@Component({
  selector: 'app-meals',
  imports: [DayPipe, EditButton, FillMenu, MealsHead, TimePipe],
  template: `
    <app-meals-head line="What we eat, and what to buy" />
    <div class="grid items-start gap-4 lg:grid-cols-12 lg:gap-6">
      <section class="card lg:col-span-8" aria-labelledby="menu-title">
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <h2 id="menu-title">{{ ahead() ? 'Next' : 'This' }} week’s menu</h2>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button type="button" class="text-btn" (click)="turn()">
              {{ ahead() ? 'Back to this week' : 'Plan next week' }}
            </button>
            <app-fill-menu [days]="days()" />
          </div>
        </div>
        <div class="mt-3 grid grid-cols-7 gap-1 sm:gap-2" role="radiogroup" aria-label="Day">
          @for (date of days(); track date) {
            <label
              class="grid min-h-16 content-center justify-items-center rounded-2xl text-soft transition-colors hover:bg-well has-checked:bg-firozi-wash has-checked:text-firozi has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-firozi"
            >
              <input
                type="radio"
                name="menu-day"
                class="sr-only"
                [attr.aria-label]="date | day: 'long'"
                [checked]="chosen() === date"
                (change)="chosen.set(date)"
              />
              <span class="text-[0.875rem]">{{ (date | day: 'dayName').slice(0, 3) }}</span>
              <span class="font-display text-2xl leading-tight">{{ +date.slice(8) }}</span>
              <span
                class="mt-0.5 h-1.5 w-1.5 rounded-full"
                [class.bg-current]="date === store.today()"
              ></span>
            </label>
          }
        </div>
        <h3 class="mb-2 mt-5">
          {{ chosen() | day: 'long' }}{{ chosen() === store.today() ? ', today' : '' }}
        </h3>
        <div class="grid gap-3 sm:grid-cols-2">
          @for (look of looks; track look.slot) {
            <label
              class="hued grid gap-1 rounded-2xl bg-tint p-4 text-deep has-focus-visible:outline-3 has-focus-visible:outline-firozi"
              [style.--hue]="look.hue"
            >
              <span class="flex justify-between gap-3 text-[0.9375rem]"
                >{{ look.slot }}
                @if (life.mealTimes(); as times) {
                  <span>{{ times[look.slot] | time }}</span>
                }
              </span>
              <textarea
                class="min-h-16 w-full resize-none bg-transparent font-display text-[1.375rem] leading-snug outline-none placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:text-deep/85"
                rows="2"
                maxlength="80"
                placeholder="Write what you will have"
                [readOnly]="store.offline()"
                [value]="life.meal(chosen(), look.slot)"
                (change)="life.setMeal(chosen(), look.slot, $any($event.target).value)"
              ></textarea>
            </label>
          }
        </div>

        <h3 class="mb-1 mt-8">Dinners {{ ahead() ? 'next' : 'this' }} week</h3>
        <ul class="rows">
          @for (date of days(); track date) {
            <li class="grid min-h-11 grid-cols-[6.5rem_1fr] items-center gap-3 py-1.5">
              <span [class]="date === store.today() ? 'font-semibold' : 'text-soft'">{{
                date | day: 'dayName'
              }}</span>
              <span style="overflow-wrap: anywhere">
                @if (life.meal(date, 'Dinner'); as dinner) {
                  {{ dinner }}
                } @else {
                  <span class="text-soft">Open</span>
                }
              </span>
            </li>
          }
        </ul>
      </section>

      <section class="card lg:col-span-4" aria-labelledby="shopping-title">
        <div class="flex items-baseline justify-between gap-3">
          <h2 id="shopping-title">Shopping list</h2>
          <p class="text-soft">{{ left() ? left() + ' to buy' : '' }}</p>
        </div>
        <form class="mt-3 flex gap-2" (submit)="add($event)">
          <input
            class="field"
            aria-label="Add to the shopping list"
            placeholder="Add milk, onions…"
            maxlength="120"
            [value]="line()"
            (input)="line.set($any($event.target).value)"
          />
          <button class="btn">Add</button>
        </form>
        @for (aisle of aisles(); track aisle.name) {
          <h3 class="mt-6 text-soft">{{ aisle.name }}</h3>
          <ul class="rows">
            @for (item of aisle.items; track item.id) {
              <li class="flex items-center gap-3">
                <label class="check-row">
                  <input
                    type="checkbox"
                    class="check"
                    [checked]="item.done"
                    (click)="tick($event, item.id, !item.done)"
                  />
                  <span [class]="item.done ? 'text-soft line-through' : ''">{{ item.title }}</span>
                </label>
                <app-edit
                  [target]="{ kind: 'life', list: 'shopping', id: item.id }"
                  [name]="item.title"
                />
              </li>
            }
          </ul>
        } @empty {
          <p class="pt-4 text-soft">Nothing to buy. Lovely.</p>
        }
        @if (left() < life.shopping().length) {
          <button type="button" class="text-btn mt-2" (click)="life.clearBought()">
            Clear what is bought
          </button>
        }
      </section>
    </div>
  `,
})
export class Meals {
  protected readonly life = inject(LifeStore);
  protected readonly store = inject(PlannerStore);
  protected readonly looks = LOOKS;
  protected readonly line = signal('');
  /** Looking at next week instead of this one. */
  protected readonly ahead = signal(false);
  protected readonly chosen = linkedSignal(() =>
    this.ahead() ? addDays(startOfWeek(this.store.today()), 7) : this.store.today(),
  );
  protected readonly days = computed(() => {
    const monday = addDays(startOfWeek(this.store.today()), this.ahead() ? 7 : 0);
    return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  });
  protected readonly left = computed(() => this.life.shopping().filter(({ done }) => !done).length);
  protected readonly aisles = computed(() =>
    AISLES.map((name) => ({
      name,
      items: this.life.shopping().filter(({ aisle }) => aisle === name),
    })).filter(({ items }) => items.length),
  );

  protected turn(): void {
    this.ahead.update((ahead) => !ahead);
  }

  protected tick(event: Event, id: string, done: boolean): void {
    if (this.store.offline()) event.preventDefault();
    this.life.patch('shopping', id, { done });
  }

  /** Several things can be written with commas between them, but "Tomatoes, 1 kg" stays whole. */
  protected add(event: Event): void {
    event.preventDefault();
    const titles = this.line()
      .split(/,(?!\s*\d)/)
      .map((title) => title.trim())
      .filter(Boolean);
    const saved = titles.every((title) =>
      this.life.save('shopping', {
        id: crypto.randomUUID(),
        title,
        aisle: aisleFor(title),
        done: false,
      }),
    );
    if (saved) this.line.set('');
  }
}
