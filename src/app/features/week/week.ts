import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, Directive, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { addDays, daysBetween, IsoDate, startOfWeek } from '../../core/dates/dates';
import { Holding } from '../../core/money/holdings';
import { PlannerEvent, Task } from '../../data/models';
import { Editor } from '../../state/editor';
import { BillDue, PlannerStore } from '../../state/planner-store';
import { WealthStore } from '../../state/wealth-store';
import { BillRow } from '../../ui/bill-row';
import { EditButton } from '../../ui/edit-button';
import { PageHead } from '../../ui/page-head';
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
  /** Deposits and bonds that end on this day. */
  matures: Holding[];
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
  imports: [
    PageHead,
    BillRow,
    DayRow,
    EditButton,
    NgTemplateOutlet,
    DayPipe,
    MoneyPipe,
    SundayReview,
    TaskRow,
    TimePipe,
  ],
  templateUrl: './week.html',
})
export class Week {
  protected readonly store = inject(PlannerStore);
  protected readonly editor = inject(Editor);
  private readonly wealth = inject(WealthStore);
  /** From the address: a Monday to open, and whether to start the review. */
  readonly week = input<IsoDate>();
  readonly review = input<string>();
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
        matures: this.wealth.open().filter((item) => item.matures === date),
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
    this.days().every(
      (day) => ![day.tasks, day.bills, day.matures, day.events].some((list) => list.length),
    ),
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

  constructor() {
    const router = inject(Router);
    effect(() => {
      const week = this.week();
      const review = this.review();
      if (week && /^\d{4}-\d\d-\d\d$/.test(week))
        this.offset.set(Math.round(daysBetween(startOfWeek(this.store.today()), week) / 7));
      if (review) this.reviewing.set(true);
      // Used once, so moving to another week afterwards is not undone by a reload.
      if (week || review) void router.navigate(['/week'], { replaceUrl: true });
    });
  }

  protected top(event: PlannerEvent): number {
    return ((event.start - this.hours()[0] * 60) / 60) * HOUR_PX;
  }
}
