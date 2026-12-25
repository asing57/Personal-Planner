import { Component, inject, input } from '@angular/core';
import { IsoDate } from '../core/dates/dates';
import { HabitToday, PlannerStore } from '../state/planner-store';
import { DayPipe } from './pipes';

const PAPER = ['--haldi', '--firozi-paper', '--rani-paper', '--tota-paper'];

/** A habit for today, with this week as seven small kites on a string. */
@Component({
  selector: 'app-habit-tile',
  imports: [DayPipe],
  host: { class: 'block' },
  template: `
    @let habit = item().habit;
    <label
      class="flex h-full items-center gap-2 rounded-2xl bg-well p-3 pl-4 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--line)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-firozi"
    >
      <span class="min-w-0 flex-1">
        <span class="block text-lg font-[650] leading-snug" style="overflow-wrap: anywhere">{{
          habit.name
        }}</span>
        <span class="block text-[0.9375rem] text-soft">
          @if (item().resting && !item().done) {
            Rest day{{ item().streak ? ', ' + item().streak + ' in a row is safe' : '' }}
          } @else if (item().streak > 0) {
            {{ item().streak }} {{ item().streak === 1 ? 'day' : 'days' }} in a row
          } @else {
            Start today
          }
        </span>
        <span class="relative mt-2.5 flex max-w-60 justify-between" aria-hidden="true">
          <span class="absolute inset-x-1 top-2 h-px bg-control/50"></span>
          @for (day of item().week; track day.date) {
            <span class="relative grid w-5 justify-items-center gap-1.5 pt-0.5">
              <span
                class="h-3 w-3 rotate-45 rounded-[2.500px]"
                [style.background]="day.state === 'done' ? colour() : 'var(--well)'"
                [class]="
                  day.state === 'done'
                    ? ''
                    : day.state === 'rest'
                      ? 'scale-50 !bg-control'
                      : 'shadow-[inset_0_0_0_1.5px_var(--control)]'
                "
              ></span>
              <span
                class="text-[0.8125rem] leading-none"
                [class]="day.date === today() ? 'font-bold' : 'text-soft'"
                >{{ (day.date | day: 'dayName').charAt(0) }}</span
              >
            </span>
          }
        </span>
      </span>
      <input
        type="checkbox"
        class="kite-check outline-none"
        [attr.aria-label]="habit.name"
        [checked]="item().done"
        (click)="toggle($event)"
      />
    </label>
  `,
})
export class HabitTile {
  readonly item = input.required<HabitToday>();
  readonly index = input(0);
  readonly today = input.required<IsoDate>();
  private readonly store = inject(PlannerStore);
  protected colour = () => `var(${PAPER[this.index() % PAPER.length]})`;

  protected toggle(event: Event): void {
    if (this.store.offline()) event.preventDefault();
    this.store.toggleHabit(this.item().habit.id);
  }
}
