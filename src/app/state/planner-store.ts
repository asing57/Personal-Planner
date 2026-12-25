import { computed, inject, Injectable, signal } from '@angular/core';
import {
  addDays,
  daysBetween,
  formatDate,
  IsoDate,
  relativeDate,
  startOfWeek,
  todayInIndia,
  weekday,
} from '../core/dates/dates';
import { streak } from '../core/habits/streak';
import { Cycle, cycleFor, isInCycle, nextDue } from '../core/money/cycle';
import { Category } from '../core/money/kinds';
import { Paise } from '../core/money/money';
import { PaymentDue, paymentsDue } from '../core/money/payments';
import { safeToSpend } from '../core/money/safe-to-spend';
import { Draft } from '../core/quick-add/draft';
import { Bill, emptyData, Goal, GoalStep, Habit, JournalEntry, PlannerData } from '../data/models';
import { PlannerRepository } from '../data/repositories';
import { sampleData } from '../data/sample/sample-data';
import { previewState } from '../data/sample/sample-repository';

export interface BillDue extends PaymentDue<Bill> {
  overdue: boolean;
}

export interface HabitToday {
  habit: Habit;
  done: boolean;
  resting: boolean;
  streak: number;
}

export interface Notice {
  text: string;
  undo?: () => void;
}

type Removable = 'tasks' | 'expenses';

@Injectable({ providedIn: 'root' })
export class PlannerStore {
  private readonly repository = inject(PlannerRepository);
  private readonly data = signal<PlannerData>(emptyData());

  readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  readonly offline = signal(previewState() === 'offline' || !navigator.onLine);
  readonly notice = signal<Notice | null>(null);
  readonly today = signal<IsoDate>(todayInIndia(new Date()));

  readonly profile = computed(() => this.data().profile);
  readonly tasks = computed(() => this.data().tasks);
  readonly events = computed(() => this.data().events);
  readonly goals = computed(() => this.data().goals);
  readonly reviewedWeeks = computed(() => this.data().reviewedWeeks);
  readonly isEmpty = computed(() => {
    const { profile, tasks, events, bills, expenses, habits, goals } = this.data();
    return !profile && ![tasks, events, bills, expenses, habits, goals].some((list) => list.length);
  });

  // Today
  readonly todayTasks = computed(() => this.tasks().filter((task) => task.date === this.today()));
  readonly topTasks = computed(() => this.todayTasks().slice(0, 3));
  readonly habitsToday = computed<HabitToday[]>(() => {
    const today = this.today();
    return this.data().habits.map((habit) => {
      const dates = new Set(
        this.data()
          .habitLogs.filter((log) => log.habitId === habit.id)
          .map((log) => log.date),
      );
      return {
        habit,
        done: dates.has(today),
        resting: habit.restDays.includes(weekday(today)),
        streak: streak(dates, habit.restDays, today),
      };
    });
  });
  /** What lifts the kite: the top tasks, and the habits that are not resting today. */
  readonly dayProgress = computed(() => {
    const items = [
      ...this.topTasks().map((task) => task.done),
      ...this.habitsToday()
        .filter((item) => !item.resting || item.done)
        .map((item) => item.done),
    ];
    return { done: items.filter(Boolean).length, total: items.length };
  });
  readonly journalToday = computed<JournalEntry>(
    () =>
      this.data().journal.find((entry) => entry.date === this.today()) ?? {
        date: this.today(),
        text: '',
        mood: null,
      },
  );

  // Money
  readonly cycle = computed<Cycle | null>(() => {
    const profile = this.profile();
    return profile && cycleFor(this.today(), profile.salaryDay);
  });
  readonly daysLeft = computed(() => {
    const cycle = this.cycle();
    return cycle ? daysBetween(this.today(), cycle.end) + 1 : 0;
  });
  readonly billsThisCycle = computed<BillDue[]>(() => {
    const cycle = this.cycle();
    return cycle ? this.billsDue(cycle) : [];
  });
  readonly nextBill = computed<BillDue | null>(() => {
    const cycle = this.cycle();
    const profile = this.profile();
    if (!cycle || !profile) return null;
    const nextCycle = cycleFor(addDays(cycle.end, 1), profile.salaryDay);
    return [...this.billsThisCycle(), ...this.billsDue(nextCycle)].find((due) => !due.paid) ?? null;
  });
  readonly cycleExpenses = computed(() => {
    const cycle = this.cycle();
    if (!cycle) return [];
    return this.data()
      .expenses.filter((expense) => isInCycle(expense.date, cycle))
      .sort((a, b) => b.date.localeCompare(a.date));
  });
  readonly spendingByCategory = computed(() => {
    const totals = new Map<Category, Paise>();
    for (const { category, amount } of this.cycleExpenses()) {
      totals.set(category, (totals.get(category) ?? 0) + amount);
    }
    return [...totals]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  });
  readonly safe = computed(() => {
    const profile = this.profile();
    if (!profile) return null;
    return safeToSpend({
      takeHome: profile.takeHome,
      fixedPayments: this.billsThisCycle(),
      plannedSavings: profile.plannedSavings,
      expenses: this.cycleExpenses().map((expense) => expense.amount),
    });
  });

  constructor() {
    void this.load();
    const refreshDay = () => this.today.set(todayInIndia(new Date()));
    document.addEventListener('visibilitychange', refreshDay);
    setInterval(refreshDay, 60_000);
    addEventListener('online', () => this.offline.set(false));
    addEventListener('offline', () => this.offline.set(true));
  }

  async load(): Promise<void> {
    this.status.set('loading');
    try {
      this.data.set(await this.repository.load(this.today()));
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }

  // Lookups used by more than one screen
  billsDue(range: Cycle): BillDue[] {
    const { bills, billPayments } = this.data();
    return paymentsDue(bills, billPayments, range).map((due) => ({
      ...due,
      overdue: !due.paid && due.dueDate < this.today(),
    }));
  }

  spentBetween(from: IsoDate, to: IsoDate): Paise {
    return this.data()
      .expenses.filter((expense) => expense.date >= from && expense.date <= to)
      .reduce((total, expense) => total + expense.amount, 0);
  }

  habitCount(habitId: string): number {
    return this.data().habitLogs.filter((log) => log.habitId === habitId).length;
  }

  habitName(habitId: string): string {
    return this.data().habits.find((habit) => habit.id === habitId)?.name ?? 'Habit';
  }

  // Changes
  /** Saves checked drafts from quick add, all in one change. */
  addDrafts(drafts: readonly Draft[]): void {
    if (!drafts.length) return;
    const added = emptyData();
    for (const draft of drafts) this.place(draft, added);
    const ids = new Set(
      [added.tasks, added.events, added.expenses, added.bills].flat().map((item) => item.id),
    );
    const without = <T extends { id: string }>(items: T[]) =>
      items.filter((item) => !ids.has(item.id));
    const only = drafts.length === 1 ? drafts[0] : null;
    // Tasks and expenses have their own Remove button, so one of those needs no Undo here.
    const canRemove = only?.kind === 'task' || only?.kind === 'expense';
    this.edit(
      (data) => ({
        ...data,
        tasks: [...data.tasks, ...added.tasks],
        events: [...data.events, ...added.events],
        expenses: [...data.expenses, ...added.expenses],
        bills: [...data.bills, ...added.bills],
      }),
      only ? this.addedMessage(only) : `${drafts.length} things added`,
      canRemove
        ? undefined
        : () =>
            this.edit((data) => ({
              ...data,
              tasks: without(data.tasks),
              events: without(data.events),
              expenses: without(data.expenses),
              bills: without(data.bills),
              billPayments: data.billPayments.filter((payment) => !ids.has(payment.billId)),
            })),
    );
  }

  private place(draft: Draft, into: PlannerData): void {
    const id = crypto.randomUUID();
    const title = draft.title.trim();
    const { date } = draft;
    switch (draft.kind) {
      case 'task':
        into.tasks.push({ id, title, date, done: false });
        break;
      case 'event':
        into.events.push({ id, title, date, start: draft.start!, minutes: draft.minutes! });
        break;
      case 'expense':
        into.expenses.push({
          id,
          note: title,
          amount: draft.amount!,
          category: draft.category,
          date,
        });
        break;
      case 'bill': {
        const firstDue = nextDue(draft.dueDay!, this.today());
        const logged = draft.billKind === 'Card bill' ? draft.alreadyLogged : null;
        into.bills.push({
          id,
          name: title,
          kind: draft.billKind,
          amount: draft.amount!,
          dueDay: draft.dueDay!,
          firstDue,
          ...(logged ? { alreadyLogged: { dueDate: firstDue, amount: logged } } : {}),
        });
      }
    }
  }

  private addedMessage(draft: Draft): string {
    if (draft.kind === 'task') return `Task added for ${this.inSentence(draft.date)}`;
    if (draft.kind === 'event') return `Event added for ${this.inSentence(draft.date)}`;
    if (draft.kind === 'bill')
      return `Bill added, first due ${formatDate(nextDue(draft.dueDay!, this.today()))}`;
    const cycle = this.cycle();
    return cycle && draft.date < cycle.start
      ? 'Expense added to an earlier pay cycle, so safe to spend stays the same'
      : 'Expense added';
  }

  toggleTask(id: string): void {
    this.edit((data) => ({
      ...data,
      tasks: data.tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task)),
    }));
  }

  toggleHabit(habitId: string): void {
    const date = this.today();
    this.edit((data) => {
      const others = data.habitLogs.filter((log) => log.habitId !== habitId || log.date !== date);
      const wasDone = others.length < data.habitLogs.length;
      return { ...data, habitLogs: wasDone ? others : [...others, { habitId, date }] };
    });
  }

  toggleBill({ bill, dueDate, paid }: BillDue): void {
    this.edit((data) => ({
      ...data,
      billPayments: paid
        ? data.billPayments.filter(
            (payment) => payment.billId !== bill.id || payment.dueDate !== dueDate,
          )
        : [...data.billPayments, { billId: bill.id, dueDate }],
    }));
  }

  toggleStep(goalId: string, stepId: string): void {
    this.edit((data) => ({
      ...data,
      goals: data.goals.map((goal) =>
        goal.id === goalId
          ? {
              ...goal,
              steps: goal.steps.map((step) =>
                step.id === stepId ? { ...step, done: !step.done } : step,
              ),
            }
          : goal,
      ),
    }));
  }

  /** Puts a goal step on tomorrow, or on today when the week ends today. */
  sendStepToWeek(goal: Goal, step: GoalStep): void {
    const today = this.today();
    const tomorrow = addDays(today, 1);
    const date = startOfWeek(tomorrow) === startOfWeek(today) ? tomorrow : today;
    const id = crypto.randomUUID();
    const task = { id, title: `${step.title} (${goal.name})`, date, done: false };
    this.edit(
      (data) => ({ ...data, tasks: [...data.tasks, task] }),
      `Step added to ${this.inSentence(date)}`,
      () => this.edit((data) => ({ ...data, tasks: data.tasks.filter((item) => item.id !== id) })),
    );
  }

  saveJournal(change: Partial<Pick<JournalEntry, 'text' | 'mood'>>): void {
    const entry = { ...this.journalToday(), ...change };
    this.edit((data) => ({
      ...data,
      journal: [...data.journal.filter((item) => item.date !== entry.date), entry],
    }));
  }

  finishReview(weekStart: IsoDate, taskIdsToMove: readonly string[]): void {
    const nextMonday = addDays(weekStart, 7);
    const count = taskIdsToMove.length;
    this.edit(
      (data) => ({
        ...data,
        tasks: data.tasks.map((task) =>
          taskIdsToMove.includes(task.id) ? { ...task, date: nextMonday } : task,
        ),
        reviewedWeeks: [...new Set([...data.reviewedWeeks, weekStart])],
      }),
      count
        ? `Week reviewed. ${count} ${count === 1 ? 'task' : 'tasks'} moved to next Monday`
        : 'Week reviewed',
    );
  }

  remove(kind: Removable, id: string, label: string): void {
    const list: { id: string }[] = this.data()[kind];
    const index = list.findIndex((item) => item.id === id);
    if (index < 0) return;
    const item = list[index];
    this.edit(
      (data) => ({
        ...data,
        [kind]: (data[kind] as { id: string }[]).filter((other) => other.id !== id),
      }),
      `Removed “${label}”`,
      () =>
        this.edit((data) => {
          const restored = [...(data[kind] as { id: string }[])];
          restored.splice(index, 0, item);
          return { ...data, [kind]: restored };
        }),
    );
  }

  clearSample(): void {
    const before = this.data();
    this.edit(
      () => emptyData(),
      'Sample data cleared',
      () => this.data.set(before),
    );
  }

  loadSample(): void {
    this.edit(() => sampleData(this.today()));
  }

  /** Every change passes through here, so offline is read-only everywhere. */
  private edit(
    change: (data: PlannerData) => PlannerData,
    message?: string,
    undo?: () => void,
  ): void {
    if (this.offline()) {
      this.notice.set({
        text: 'You are offline, so this change was not saved. Try again when you are connected.',
      });
      return;
    }
    this.data.update(change);
    if (message) this.notice.set({ text: message, undo });
  }

  private inSentence(date: IsoDate): string {
    const text = relativeDate(date, this.today());
    return daysBetween(this.today(), date) <= 1 ? text.toLowerCase() : text;
  }
}
