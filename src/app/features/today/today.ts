import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucidePlus } from '@lucide/angular';
import { addDays, daysBetween, IsoDate, startOfWeek, weekday } from '../../core/dates/dates';
import { agoText, dueText, hoursText } from '../../core/life/dates';
import { habitLook, HUES } from '../../core/life/habit-look';
import { rupees } from '../../core/money/money';
import { MEAL_SLOTS } from '../../data/life';
import { Appearance } from '../../state/appearance';
import { Editor } from '../../state/editor';
import { LifeStore, TARGETS } from '../../state/life-store';
import { MAX_HABITS } from '../../data/models';
import { PlannerStore } from '../../state/planner-store';
import { WealthStore } from '../../state/wealth-store';
import { Avatar } from '../../ui/avatar';
import { CardHead } from '../../ui/card-head';
import { ChoreRow } from '../../ui/chore-row';
import { SceneKite } from '../../ui/festival-scene';
import { HabitTile } from '../../ui/habit-tile';
import { MoodPicker } from '../../ui/mood-picker';
import { DayPipe, MoneyPipe, TimePipe } from '../../ui/pipes';
import { SkyHero } from '../../ui/sky-hero';
import { TaskRow } from '../../ui/task-row';

@Component({
  selector: 'app-today',
  imports: [
    Avatar,
    CardHead,
    ChoreRow,
    DayPipe,
    HabitTile,
    LucidePlus,
    MoneyPipe,
    MoodPicker,
    RouterLink,
    SkyHero,
    TaskRow,
    TimePipe,
  ],
  templateUrl: './today.html',
})
export class Today {
  protected readonly maxHabits = MAX_HABITS;
  protected readonly store = inject(PlannerStore);
  protected readonly life = inject(LifeStore);
  protected readonly wealth = inject(WealthStore);
  protected readonly appearance = inject(Appearance);
  protected readonly editor = inject(Editor);
  protected readonly slots = MEAL_SLOTS;
  protected readonly targets = TARGETS;
  protected readonly hours = hoursText;

  /** One kite for each thing that counts today. Finished ones are in the air. */
  protected readonly kites = computed<SceneKite[]>(() => [
    ...this.store.topTasks().map(({ id, done }, index) => ({
      id,
      up: done,
      hue: HUES[(index * 3 + 1) % HUES.length],
    })),
    ...this.store
      .habitsToday()
      .filter((item) => !item.resting || item.done)
      .map(({ habit, done }, index) => ({
        id: habit.id,
        up: done,
        hue: habitLook(habit.name, index).hue,
      })),
  ]);
  protected readonly habitsDone = computed(
    () => this.store.habitsToday().filter((item) => item.done).length,
  );
  protected readonly events = computed(() =>
    this.store
      .events()
      .filter((event) => event.date === this.store.today())
      .sort((a, b) => a.start - b.start),
  );

  /** What waits tomorrow, timed things first. */
  protected readonly tomorrow = computed(() => {
    const date = addDays(this.store.today(), 1);
    const events = this.store
      .events()
      .filter((event) => event.date === date)
      .sort((a, b) => a.start - b.start)
      .map(({ id, title, start }) => ({ id, title, start: start as number | null }));
    const tasks = this.store
      .tasks()
      .filter((task) => task.date === date && !task.done)
      .map(({ id, title }) => ({ id, title, start: null }));
    return [...events, ...tasks].slice(0, 4);
  });

  /** The nearest birthdays and the people to call, at most three in all. */
  protected readonly people = computed(() => {
    const today = this.store.today();
    const soon = this.life
      .birthdays()
      .filter((person) => daysBetween(today, person.nextBirthday!) <= 21)
      .map((person) => ({
        ...person,
        call: false,
        why: `Birthday ${dueText(person.nextBirthday!, today).toLowerCase()}`,
      }));
    const calls = this.life.toCall().map((person) => ({
      ...person,
      call: true,
      why: person.last ? `Last spoke ${agoText(person.last, today).toLowerCase()}` : 'Time to talk',
    }));
    const shown = new Set(soon.slice(0, 2).map(({ id }) => id));
    return [...soon.slice(0, 2), ...calls.filter(({ id }) => !shown.has(id))].slice(0, 3);
  });

  /** Rounded down to a whole rupee, so the daily figure never promises too much. */
  protected readonly perDay = computed(() => {
    const amount = this.store.safe()?.amount ?? 0;
    return Math.floor(amount / this.store.daysLeft() / rupees(1)) * rupees(1);
  });

  protected readonly reviewDue = computed(() => {
    const today = this.store.today();
    return (
      weekday(today) === 0 &&
      !this.store.isEmpty() &&
      !this.store.reviewedWeeks().includes(startOfWeek(today))
    );
  });

  protected due(date: IsoDate): string {
    const text = dueText(date, this.store.today());
    return text.endsWith('late') ? text : `due ${text.toLowerCase()}`;
  }

  protected maturing(date: IsoDate): string {
    const today = this.store.today();
    return date < today
      ? `matured ${agoText(date, today).toLowerCase()}`
      : `matures ${dueText(date, today).toLowerCase()}`;
  }

  protected moveLeft(): void {
    this.store.moveToToday(this.store.leftTasks().map((task) => task.id));
  }
}
