import { Component, computed, inject } from '@angular/core';
import { addDays, formatDate, IsoDate, weekday } from '../../core/dates/dates';
import { habitLook } from '../../core/life/habit-look';
import { Editor } from '../../state/editor';
import { MAX_HABITS } from '../../data/models';
import { PlannerStore } from '../../state/planner-store';
import { HabitIconView } from '../../ui/habit-icon';
import { HabitTile } from '../../ui/habit-tile';
import { PageHead } from '../../ui/page-head';

const DAYS = 28;

@Component({
  selector: 'app-habits',
  imports: [HabitIconView, HabitTile, PageHead],
  template: `
    <app-page-head path="habits" [line]="line()">
      @if (store.habits().length < maxHabits) {
        <button type="button" class="btn" (click)="editor.open({ kind: 'habits', id: null })">
          Add a habit
        </button>
      }
    </app-page-head>
    @if (store.habitsToday().length) {
      <div class="grid grid-cols-2 gap-3 md:grid-cols-3 lg:gap-4 xl:grid-cols-4 2xl:grid-cols-5">
        @for (item of store.habitsToday(); track item.habit.id) {
          <app-habit-tile [item]="item" [index]="$index" />
        }
      </div>

      <section class="card mt-6" aria-labelledby="month-title">
        <h2 id="month-title">The last four weeks</h2>
        <p class="mt-1 text-soft">
          A filled mark is a day you did it, a dot is a rest day. Missing one is only a gap.
        </p>
        <ul class="mt-4 grid gap-4">
          @for (row of rows(); track row.id) {
            <li
              class="hued grid items-center gap-x-5 gap-y-1.5 md:grid-cols-[13rem_1fr_7rem]"
              [style.--hue]="row.look.hue"
            >
              <span class="flex min-w-0 items-center gap-2.5 font-medium">
                <app-habit-icon class="text-deep" [name]="row.look.icon" [size]="19" />
                <span class="min-w-0" style="overflow-wrap: anywhere">{{ row.name }}</span>
                <span class="ml-auto whitespace-nowrap font-normal text-soft md:hidden"
                  >{{ row.done }} of {{ row.wanted }}</span
                >
              </span>
              <span
                class="grid items-center justify-items-center"
                style="grid-template-columns: repeat(28, minmax(0, 1fr))"
                aria-hidden="true"
              >
                @for (day of row.days; track day.date) {
                  <span
                    class="aspect-square rounded-full transition-colors"
                    [title]="day.title"
                    [class]="
                      day.state === 'done'
                        ? 'w-[52%] max-w-3.5 bg-paper'
                        : day.state === 'rest'
                          ? 'w-[24%] max-w-1.5 bg-control/60'
                          : 'w-[52%] max-w-3.5 bg-tint-strong/70'
                    "
                  ></span>
                }
              </span>
              <span class="hidden text-right text-soft md:block"
                >{{ row.done }} of {{ row.wanted }}<span class="sr-only"> days</span></span
              >
            </li>
          }
        </ul>
      </section>
    } @else {
      <div class="card max-w-2xl">
        <p class="mb-5 text-lg">
          Start with one habit that takes five minutes. Give it rest days, so a day off never breaks
          your run.
        </p>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" class="btn" (click)="editor.open({ kind: 'habits', id: null })">
            Add my first habit
          </button>
          <button type="button" class="text-btn" (click)="store.loadSample()">
            Try with sample data
          </button>
        </div>
      </div>
    }
  `,
})
export class Habits {
  protected readonly maxHabits = MAX_HABITS;
  protected readonly store = inject(PlannerStore);
  protected readonly editor = inject(Editor);

  protected readonly line = computed(() => {
    const items = this.store.habitsToday();
    if (!items.length) return '';
    return `${items.filter((item) => item.done).length} of ${items.length} done today`;
  });

  protected readonly rows = computed(() => {
    const today = this.store.today();
    return this.store.habits().map(({ id, name, restDays }, index) => {
      const dates = this.store.habitDates(id);
      const days = Array.from({ length: DAYS }, (_, i) => {
        const date: IsoDate = addDays(today, i - DAYS + 1);
        const rests = restDays.includes(weekday(date));
        const state = dates.has(date) ? 'done' : rests ? 'rest' : 'open';
        const words = { done: 'done', rest: 'rest day', open: 'not done' }[state];
        return { date, state, title: `${formatDate(date, 'weekday')}: ${words}` };
      });
      const done = days.filter((day) => day.state === 'done').length;
      const wanted = days.filter((day) => day.state !== 'rest').length;
      return { id, name, days, done, wanted, look: habitLook(name, index) };
    });
  });
}
