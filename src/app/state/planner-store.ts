import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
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
import { Cycle, cycleFor, dueDatesIn, isInCycle, nextDue } from '../core/money/cycle';
import { Category, guessBillKind } from '../core/money/kinds';
import { Paise } from '../core/money/money';
import { PaymentDue, paymentsDue } from '../core/money/payments';
import { safeToSpend } from '../core/money/safe-to-spend';
import { Draft } from '../core/quick-add/draft';
import {
  Bill,
  emptyData,
  Goal,
  GoalStep,
  Habit,
  JournalEntry,
  MAX_GOALS,
  MAX_HABITS,
  PlannerData,
  Profile,
  SalaryCycle,
} from '../data/models';
import { LifeData } from '../data/life';
import { OwnRepository, PlannerRepository } from '../data/repositories';
import { sampleData } from '../data/sample/sample-data';
import { previewState, SampleRepository } from '../data/sample/sample-repository';
import { AccountStore } from './account-store';
import { clearCopy, PATIENCE_MS, readCopy, writeCopy } from './offline-copy';

export interface BillDue extends PaymentDue<Bill> {
  overdue: boolean;
}

export interface HabitToday {
  habit: Habit;
  done: boolean;
  resting: boolean;
  streak: number;
  /** Monday to Sunday of this week. */
  week: { date: IsoDate; state: 'done' | 'rest' | 'open' | 'missed' }[];
}

export interface Notice {
  text: string;
  undo?: () => void;
}

export type Removable = 'tasks' | 'events' | 'expenses' | 'bills' | 'habits' | 'goals';

/** What first-time setup collects. Every part can be skipped. */
export interface SetupAnswers {
  name: string;
  salaryDay: number | null;
  takeHome: Paise | null;
  /** Spent since payday, before using the app. */
  spentSoFar: Paise;
  payments: { name: string; amount: Paise; dueDay: number }[];
  goal: { name: string; target: Paise | null; monthly: Paise } | null;
  habits: string[];
}

const RETRY_MS = 15_000;
/** After this long in the background, the plan is read again, in case it changed on another device. */
const REFRESH_AFTER_MS = 5 * 60_000;

@Injectable({ providedIn: 'root' })
export class PlannerStore {
  private readonly account = inject(AccountStore);
  private readonly own = inject(OwnRepository);
  private readonly sample = inject(SampleRepository);
  private readonly data = signal<PlannerData>(emptyData());
  /** What the database is known to hold. Everything different from it still has to be saved. */
  private saved = this.data();
  private saving = false;
  private loadedAt = 0;
  /** Changes when another plan is opened, so late answers for the old one are ignored. */
  private turn = 0;

  readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly connected = signal(previewState() !== 'offline' && navigator.onLine);
  /** The account could not be reached, so an earlier copy is showing. */
  readonly stale = signal(false);
  /** The plan can be read but not changed. */
  readonly offline = computed(() => !this.connected() || this.stale());
  readonly saveState = signal<'saved' | 'saving' | 'problem'>('saved');
  /** A signed-in person can look at the sample without touching their own plan. */
  private readonly wantsSample = signal(false);
  readonly ownerId = computed(() =>
    this.account.consent() === 'given' && !this.wantsSample()
      ? (this.account.account()?.id ?? null)
      : null,
  );
  readonly isSample = computed(() => !this.ownerId());
  /** Made-up things are on screen, not an empty plan and not somebody's own. */
  readonly showingSample = signal(false);
  readonly notice = signal<Notice | null>(null);
  readonly today = signal<IsoDate>(todayInIndia(new Date()));

  readonly name = computed(() => this.data().name);
  readonly profile = computed(() => this.data().profile);
  readonly tasks = computed(() => this.data().tasks);
  readonly events = computed(() => this.data().events);
  readonly goals = computed(() => this.data().goals);
  /** Read and changed through LifeStore. */
  readonly life = computed(() => this.data().life);
  readonly reviewedWeeks = computed(() => this.data().reviewedWeeks);
  readonly isEmpty = computed(() => {
    const { profile, tasks, events, bills, expenses, habits, goals, life } = this.data();
    const lists = [tasks, events, bills, expenses, habits, goals, ...Object.values(life)];
    return !profile && !lists.some((list) => list.length);
  });

  // Today
  readonly todayTasks = computed(() => this.tasks().filter((task) => task.date === this.today()));
  readonly topTasks = computed(() => this.todayTasks().slice(0, 3));
  /** Unfinished tasks from the last two weeks. */
  readonly leftTasks = computed(() =>
    this.tasks().filter(
      (task) => !task.done && task.date < this.today() && task.date >= addDays(this.today(), -14),
    ),
  );
  readonly habits = computed(() => this.data().habits);
  readonly bills = computed(() => this.data().bills);
  readonly expenses = computed(() => this.data().expenses);
  readonly journal = computed(() => this.data().journal);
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
        week: Array.from({ length: 7 }, (_, index) => {
          const date = addDays(startOfWeek(today), index);
          const state = dates.has(date)
            ? 'done'
            : habit.restDays.includes(weekday(date))
              ? 'rest'
              : date < today
                ? 'missed'
                : 'open';
          return { date, state };
        }),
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
  /** Pay and savings for this cycle. They can differ from the usual ones. */
  readonly pay = computed(() => {
    const cycle = this.cycle();
    return (
      this.data().cycles.find(({ start, end }) => start === cycle?.start && end === cycle.end) ??
      this.profile()
    );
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
    const pay = this.pay();
    if (!pay) return null;
    return safeToSpend({
      takeHome: pay.takeHome,
      fixedPayments: this.billsThisCycle(),
      plannedSavings: pay.plannedSavings,
      expenses: this.cycleExpenses().map((expense) => expense.amount),
    });
  });

  constructor() {
    // Opens the right plan at the start, and again after signing in or out.
    effect(() => {
      const waiting =
        this.account.status() === 'loading' ||
        (!!this.account.account() && this.account.consent() !== 'given');
      const owner = this.ownerId();
      if (waiting) return;
      untracked(() => {
        if (!owner && !this.account.account()) {
          clearCopy();
          this.wantsSample.set(false);
        }
        void this.open();
      });
    });

    const wake = () => {
      this.today.set(todayInIndia(new Date()));
      if (document.visibilityState !== 'visible' || !this.ownerId()) return;
      if (Date.now() - this.loadedAt > REFRESH_AFTER_MS) void this.refresh();
    };
    document.addEventListener('visibilitychange', wake);
    setInterval(() => this.today.set(todayInIndia(new Date())), 60_000);
    addEventListener('online', () => {
      this.connected.set(previewState() !== 'offline');
      if (this.ownerId()) void this.refresh();
    });
    addEventListener('offline', () => this.connected.set(false));
    addEventListener('beforeunload', (event) => {
      if (this.unsaved()) event.preventDefault();
    });
    // A new salary cycle keeps the pay it started with, even when the usual pay changes later.
    effect(() => {
      const cycle = this.cycle();
      if (this.status() !== 'ready' || !this.ownerId() || this.offline() || !cycle) return;
      untracked(() => {
        const { cycles, profile } = this.data();
        if (!profile || cycles.some(({ start }) => start === cycle.start)) return;
        const { takeHome, plannedSavings } = profile;
        this.edit((data) => ({
          ...data,
          cycles: [...data.cycles, { ...cycle, takeHome, plannedSavings }],
        }));
      });
    });
  }

  /** Shows the plan of the person signed in, or the sample. */
  async load(): Promise<void> {
    return this.open();
  }

  private async open(): Promise<void> {
    const turn = ++this.turn;
    this.status.set('loading');
    this.stale.set(false);
    this.saveState.set('saved');
    const showCopy = (): boolean => {
      const owner = this.ownerId();
      const copy = owner && readCopy(owner);
      if (!copy) return false;
      this.stale.set(true);
      this.show(copy);
      return true;
    };
    // A slow account does not keep anyone waiting: the last plan shows meanwhile, read-only.
    const slow = setTimeout(() => turn === this.turn && showCopy(), PATIENCE_MS);
    try {
      const data = await this.repository().load(this.today());
      if (turn !== this.turn) return;
      this.stale.set(false);
      this.show(data);
      if (this.ownerId()) void this.own.recordVisit(this.today()).catch(() => undefined);
    } catch {
      if (turn === this.turn && !this.stale() && !showCopy()) this.status.set('error');
    } finally {
      clearTimeout(slow);
    }
  }

  /** Reads the plan again without covering the screen. Unsaved changes go first. */
  async refresh(): Promise<void> {
    if (this.status() !== 'ready') return this.open();
    if (this.unsaved()) await this.sync();
    if (this.unsaved()) return;
    const turn = this.turn;
    const before = this.data();
    try {
      const data = await this.repository().load(this.today());
      // Something was changed while waiting. Keep that, and read again another time.
      if (turn !== this.turn || this.data() !== before) return;
      this.show(data);
      this.stale.set(false);
    } catch {
      // What is on screen stays. Saving reports its own problems.
    }
  }

  private repository(): PlannerRepository {
    return this.ownerId() ? this.own : this.sample;
  }

  private show(data: PlannerData): void {
    this.saved = data;
    this.data.set(data);
    this.showingSample.set(this.isSample() && !this.isEmpty());
    this.loadedAt = Date.now();
    this.status.set('ready');
    this.keepCopy();
  }

  private keepCopy(): void {
    const owner = this.ownerId();
    if (owner && !this.stale()) writeCopy(owner, this.saved);
  }

  private unsaved(): boolean {
    return !!this.ownerId() && this.saved !== this.data();
  }

  /** Saves everything that differs, one version after another. */
  async sync(): Promise<void> {
    if (!this.ownerId() || this.saving) return;
    const turn = this.turn;
    this.saving = true;
    this.saveState.set('saving');
    try {
      while (turn === this.turn && this.unsaved()) {
        const target = this.data();
        await this.own.save(this.saved, target);
        if (turn !== this.turn) break;
        this.saved = target;
        this.keepCopy();
      }
      if (turn === this.turn) this.saveState.set('saved');
    } catch {
      if (turn === this.turn) {
        this.saveState.set('problem');
        setTimeout(() => {
          if (turn === this.turn && this.saveState() === 'problem') void this.sync();
        }, RETRY_MS);
      }
    } finally {
      this.saving = false;
      // A plan opened while the old one was still saving may have changes of its own.
      if (turn !== this.turn && this.unsaved()) void this.sync();
    }
  }

  /** Goes back to what the account holds, when a change can never be saved. */
  dropUnsaved(): void {
    void this.open();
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

  habitDates(habitId: string): Set<IsoDate> {
    return new Set(
      this.data()
        .habitLogs.filter((log) => log.habitId === habitId)
        .map((log) => log.date),
    );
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
    this.edit(
      (data) => ({
        ...data,
        tasks: [...data.tasks, ...added.tasks],
        events: [...data.events, ...added.events],
        expenses: [...data.expenses, ...added.expenses],
        bills: [...data.bills, ...added.bills],
      }),
      only ? this.addedMessage(only) : `${drafts.length} things added`,
      () =>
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

  /** For LifeStore, so daily life is saved, repeated and kept offline like everything else. */
  changeLife(change: (life: LifeData) => LifeData, message?: string, undo?: () => void): boolean {
    if (!this.canChange()) return false;
    this.edit((data) => ({ ...data, life: change(data.life) }), message, undo);
    return true;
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

  /** A counted habit is done once its number is reached, and open again below it. */
  settleHabit(habitId: string, value: number): void {
    const item = this.habitsToday().find(({ habit }) => habit.id === habitId);
    if (item?.habit.target && item.done !== value >= item.habit.target) this.toggleHabit(habitId);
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

  /** Every delete can be undone, together with everything that belongs to it. */
  remove(kind: Removable, id: string, label: string): void {
    const before = this.data();
    const index = (before[kind] as { id: string }[]).findIndex((item) => item.id === id);
    if (index < 0) return;
    const payments = before.billPayments.filter(({ billId }) => billId === id);
    const logs = before.habitLogs.filter(({ habitId }) => habitId === id);
    const links = new Map(
      before.goals
        .filter((goal) => goal.habit?.habitId === id)
        .map((goal) => [goal.id, goal.habit]),
    );
    const linked = new Set(
      before.life.holdings.filter(({ goalId }) => goalId === id).map((item) => item.id),
    );
    /** What was put aside for a removed goal stays, without the link. */
    const relink = (life: LifeData, goalId: string | null): LifeData => ({
      ...life,
      holdings: life.holdings.map((item) =>
        linked.has(item.id) && !item.bucket ? { ...item, goalId } : item,
      ),
    });
    this.edit(
      (data) => ({
        ...data,
        ...(linked.size && { life: relink(data.life, null) }),
        [kind]: (data[kind] as { id: string }[]).filter((item) => item.id !== id),
        ...(payments.length && {
          billPayments: data.billPayments.filter(({ billId }) => billId !== id),
        }),
        ...(kind === 'habits' && {
          habitLogs: data.habitLogs.filter(({ habitId }) => habitId !== id),
          goals: data.goals.map((goal) =>
            goal.habit?.habitId === id ? { ...goal, habit: undefined } : goal,
          ),
        }),
      }),
      `Removed “${label}”`,
      () =>
        this.edit((data) => {
          const restored = [...(data[kind] as { id: string }[])];
          restored.splice(index, 0, before[kind][index]);
          return {
            ...data,
            ...(kind === 'habits' && {
              habitLogs: [...data.habitLogs, ...logs],
              goals: data.goals.map((goal) =>
                links.has(goal.id) ? { ...goal, habit: links.get(goal.id) } : goal,
              ),
            }),
            ...(payments.length && { billPayments: [...data.billPayments, ...payments] }),
            ...(linked.size && { life: relink(data.life, id) }),
            [kind]: restored,
          };
        }),
    );
  }

  /** Saves corrections to something that already exists. */
  change(kind: 'tasks' | 'events' | 'expenses' | 'bills', id: string, draft: Draft): void {
    const title = draft.title.trim();
    const { date } = draft;
    const swap = <T extends { id: string }>(items: T[], change: (item: T) => T) =>
      items.map((item) => (item.id === id ? change(item) : item));
    this.edit((data) => {
      switch (kind) {
        case 'tasks':
          return { ...data, tasks: swap(data.tasks, (task) => ({ ...task, title, date })) };
        case 'events':
          return {
            ...data,
            events: swap(data.events, (event) => ({
              ...event,
              title,
              date,
              start: draft.start!,
              minutes: draft.minutes!,
            })),
          };
        case 'expenses':
          return {
            ...data,
            expenses: swap(data.expenses, (expense) => ({
              ...expense,
              note: title,
              amount: draft.amount!,
              category: draft.category,
              date,
            })),
          };
        case 'bills':
          return this.withBill(data, id, title, draft);
      }
    }, 'Changes saved');
  }

  private withBill(data: PlannerData, id: string, name: string, draft: Draft): PlannerData {
    const old = data.bills.find((bill) => bill.id === id);
    const cycle = this.cycle();
    if (!old) return data;
    const dueDay = draft.dueDay!;
    const moved = dueDay !== old.dueDay;
    const waiting = !!old.firstDue && old.firstDue > this.today();
    const firstDue = moved && waiting ? nextDue(dueDay, this.today()) : old.firstDue;
    const now = cycle ? dueDatesIn(cycle, dueDay).filter((d) => !firstDue || d >= firstDue) : [];
    const loggedFor = now[0] ?? nextDue(dueDay, this.today());
    const bill: Bill = {
      id,
      name,
      kind: draft.billKind,
      amount: draft.amount!,
      dueDay,
      ...(firstDue && { firstDue }),
      ...(draft.billKind === 'Card bill' &&
        draft.alreadyLogged && {
          alreadyLogged: { dueDate: loggedFor, amount: draft.alreadyLogged },
        }),
    };
    return {
      ...data,
      bills: data.bills.map((item) => (item.id === id ? bill : item)),
      // A payment already ticked in this cycle stays ticked on the new due date.
      billPayments:
        moved && cycle && now.length
          ? data.billPayments.map((payment) =>
              payment.billId === id && isInCycle(payment.dueDate, cycle)
                ? { ...payment, dueDate: now[0] }
                : payment,
            )
          : data.billPayments,
    };
  }

  moveToToday(ids: readonly string[]): void {
    const before = new Map(this.tasks().map((task) => [task.id, task.date]));
    const today = this.today();
    this.edit(
      (data) => ({
        ...data,
        tasks: data.tasks.map((task) => (ids.includes(task.id) ? { ...task, date: today } : task)),
      }),
      ids.length === 1 ? 'Task moved to today' : `${ids.length} tasks moved to today`,
      () =>
        this.edit((data) => ({
          ...data,
          tasks: data.tasks.map((task) =>
            ids.includes(task.id) ? { ...task, date: before.get(task.id) ?? task.date } : task,
          ),
        })),
    );
  }

  /** Adds a habit, or changes the one with the same id. */
  saveHabit(habit: Habit): void {
    this.edit((data) => put(data, 'habits', habit, MAX_HABITS), 'Habit saved');
  }

  saveGoal(goal: Goal): void {
    this.edit((data) => put(data, 'goals', goal, MAX_GOALS), 'Goal saved');
  }

  saveSettings(name: string, profile: Profile | null): void {
    const cycle = profile && cycleFor(this.today(), profile.salaryDay);
    this.edit(
      (data) => ({
        ...data,
        name,
        profile,
        cycles: cycle ? withCycle(data.cycles, { ...cycle, ...payOf(profile) }) : data.cycles,
      }),
      'Changes saved',
    );
  }

  /** Changes pay and savings for the current cycle only, for example in a bonus month. */
  saveCyclePay(takeHome: Paise, plannedSavings: Paise): void {
    const cycle = this.cycle();
    if (!cycle) return;
    this.edit(
      (data) => ({
        ...data,
        cycles: withCycle(data.cycles, { ...cycle, takeHome, plannedSavings }),
      }),
      'Pay saved for this cycle only',
    );
  }

  finishSetup(answers: SetupAnswers): void {
    const today = this.today();
    const { salaryDay, takeHome, goal } = answers;
    const id = () => crypto.randomUUID();
    const profile: Profile | null =
      salaryDay !== null && takeHome !== null
        ? { salaryDay, takeHome, plannedSavings: goal?.monthly ?? 0 }
        : null;
    const cycle = profile && cycleFor(today, profile.salaryDay);
    const start = cycle?.start ?? today;
    const bills: Bill[] = answers.payments.map(({ name, amount, dueDay }) => ({
      id: id(),
      name,
      kind: guessBillKind(name),
      amount,
      dueDay,
      // This cycle's pay covered these payments, also the ones that are already over.
      firstDue: start,
    }));
    this.edit((data) => ({
      ...data,
      name: answers.name.trim(),
      profile,
      cycles: cycle ? withCycle(data.cycles, { ...cycle, ...payOf(profile) }) : data.cycles,
      bills: [...data.bills, ...bills],
      billPayments: [
        ...data.billPayments,
        ...bills.flatMap((bill) =>
          (cycle ? dueDatesIn(cycle, bill.dueDay) : [])
            .filter((dueDate) => dueDate < today)
            .map((dueDate) => ({ billId: bill.id, dueDate })),
        ),
      ],
      expenses: answers.spentSoFar
        ? [
            ...data.expenses,
            {
              id: id(),
              note: 'Spent before I started',
              amount: answers.spentSoFar,
              category: 'Other' as const,
              date: today,
            },
          ]
        : data.expenses,
      habits: [
        ...data.habits,
        ...answers.habits
          .slice(0, MAX_HABITS - data.habits.length)
          .map((name) => ({ id: id(), name, restDays: [] })),
      ],
      goals:
        goal && data.goals.length < MAX_GOALS
          ? [
              ...data.goals,
              {
                id: id(),
                name: goal.name,
                steps: [],
                ...(goal.target && {
                  savings: { monthly: goal.monthly, saved: 0, target: goal.target },
                }),
              },
            ]
          : data.goals,
    }));
  }

  /** Everything the account holds, for the download in Settings. */
  exportData(): PlannerData {
    return this.data();
  }

  async deleteAccount(): Promise<void> {
    await this.own.deleteAccount();
    this.turn++;
    clearCopy();
    await this.account.signOut();
  }

  clearSample(): void {
    if (this.account.account()) return this.wantsSample.set(false);
    const before = this.data();
    if (!this.canChange()) return;
    this.showingSample.set(false);
    this.edit(
      () => emptyData(),
      'Sample data cleared',
      () => {
        this.data.set(before);
        this.showingSample.set(true);
      },
    );
  }

  /** The sample never touches a signed-in person's own plan. */
  loadSample(): void {
    if (this.ownerId()) this.wantsSample.set(true);
    else if (this.canChange()) {
      this.edit(() => sampleData(this.today()));
      this.showingSample.set(true);
    }
  }

  /** False while the plan can only be read. Says why. */
  canChange(): boolean {
    if (!this.offline()) return true;
    this.notice.set({
      text: this.connected()
        ? 'Your account cannot be reached, so this change was not saved. Try again soon.'
        : 'You are offline, so this change was not saved. Try again when you are connected.',
    });
    return false;
  }

  /** Every change passes through here, so offline is read-only everywhere. */
  private edit(
    change: (data: PlannerData) => PlannerData,
    message?: string,
    undo?: () => void,
  ): void {
    if (!this.canChange()) return;
    this.data.update(change);
    if (message) this.notice.set({ text: message, undo });
    void this.sync();
  }

  private inSentence(date: IsoDate): string {
    const text = relativeDate(date, this.today());
    return daysBetween(this.today(), date) <= 1 ? text.toLowerCase() : text;
  }
}

const payOf = ({ takeHome, plannedSavings }: Profile) => ({ takeHome, plannedSavings });

const withCycle = (cycles: SalaryCycle[], cycle: SalaryCycle): SalaryCycle[] => [
  ...cycles.filter(({ start }) => start !== cycle.start),
  cycle,
];

/** Replaces the item with the same id, or adds it when there is still room. */
function put<K extends 'habits' | 'goals'>(
  data: PlannerData,
  kind: K,
  item: PlannerData[K][number],
  limit: number,
): PlannerData {
  const items = data[kind] as { id: string }[];
  const exists = items.some(({ id }) => id === item.id);
  if (!exists && items.length >= limit) return data;
  return {
    ...data,
    [kind]: exists ? items.map((old) => (old.id === item.id ? item : old)) : [...items, item],
  };
}
