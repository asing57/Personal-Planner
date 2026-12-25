import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, Directive, inject, input, signal } from '@angular/core';
import { addDays, IsoDate, startOfWeek } from '../../core/dates/dates';
import { PlannerEvent, Task } from '../../data/models';
import { BillDue, PlannerStore } from '../../state/planner-store';
import { BillRow } from '../../ui/bill-row';
import { DayPipe, MoneyPipe, TimePipe } from '../../ui/pipes';
import { TaskRow } from '../../ui/task-row';
import { layOutDay, PlacedEvent } from './day-layout';
import { SundayReview } from './sunday-review';

const HOUR_PX = 46;

interface WeekDay {
  date: IsoDate;
  isToday: boolean;
  tasks: Task[];
  bills: BillDue[];
  events: PlannerEvent[];
  placed: PlacedEvent[];
}

/** Tells the template checker that a day row receives a WeekDay. */
@Directive({ selector: 'ng-template[appDayRow]' })
export class DayRow {
  readonly appDayRow = input.required<WeekDay[]>();
  static ngTemplateContextGuard(_: DayRow, context: unknown): context is { $implicit: WeekDay } {
    return true;
  }
}

@Component({
  selector: 'app-week',
  imports: [BillRow, DayRow, NgTemplateOutlet, DayPipe, MoneyPipe, SundayReview, TaskRow, TimePipe],
  templateUrl: './week.html',
})
export class Week {
  protected readonly store = inject(PlannerStore);
  protected readonly hourPx = HOUR_PX;
  protected readonly reviewing = signal(false);
  /** Weeks away from the current one. */
  protected readonly offset = signal(0);

  protected readonly monday = computed(() =>
    addDays(startOfWeek(this.store.today()), this.offset() * 7),
  );
  protected readonly sunday = computed(() => addDays(this.monday(), 6));
  protected readonly reviewed = computed(() => this.store.reviewedWeeks().includes(this.monday()));
  protected readonly title = computed(() => {
    const names: Record<number, string> = { [-1]: 'Last week', 0: 'This week', 1: 'Next week' };
    return names[this.offset()] ?? 'Week';
  });

  protected readonly days = computed<WeekDay[]>(() => {
    const bills = this.store.billsDue({ start: this.monday(), end: this.sunday() });
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(this.monday(), index);
      const events = this.store
        .events()
        .filter((event) => event.date === date)
        .sort((a, b) => a.start - b.start);
      return {
        date,
        isToday: date === this.store.today(),
        tasks: this.store.tasks().filter((task) => task.date === date),
        bills: bills.filter((bill) => bill.dueDate === date),
        events,
        placed: layOutDay(events),
      };
    });
  });
  /** Days already over, only while looking at the current week. */
  protected readonly earlierDays = computed(() =>
    this.offset() === 0 ? this.days().filter((day) => day.date < this.store.today()) : [],
  );
  protected readonly listedDays = computed(() => this.days().slice(this.earlierDays().length));
  protected readonly isEmpty = computed(() =>
    this.days().every((day) => !day.tasks.length && !day.bills.length && !day.events.length),
  );

  /** Shows 8 am to 8 pm, stretched when something falls outside. */
  protected readonly hours = computed(() => {
    const events = this.days().flatMap((day) => day.events);
    const first = Math.min(8, ...events.map((event) => Math.floor(event.start / 60)));
    const last = Math.max(
      20,
      ...events.map((event) => Math.ceil((event.start + event.minutes) / 60)),
    );
    return Array.from({ length: Math.min(24, last) - first }, (_, index) => first + index);
  });

  protected top(event: PlannerEvent): number {
    return ((event.start - this.hours()[0] * 60) / 60) * HOUR_PX;
  }
}
