import { IsoDate } from '../core/dates/dates';
import { Cycle } from '../core/money/cycle';
import { BillKind, Category } from '../core/money/kinds';
import { Paise } from '../core/money/money';
import { MonthlyBill, PaidRecord } from '../core/money/payments';

export interface Profile {
  /** Day of the month, 1-31. */
  salaryDay: number;
  takeHome: Paise;
  plannedSavings: Paise;
}

/** What was planned for one salary cycle. It keeps old cycles right when the pay changes later. */
export interface SalaryCycle extends Cycle {
  takeHome: Paise;
  plannedSavings: Paise;
}

export interface Task {
  id: string;
  title: string;
  date: IsoDate;
  done: boolean;
}

export interface PlannerEvent {
  id: string;
  title: string;
  date: IsoDate;
  /** Minutes after midnight, India time. */
  start: number;
  minutes: number;
}

export interface Bill extends MonthlyBill {
  name: string;
  kind: BillKind;
}

export type BillPayment = PaidRecord;

export interface Expense {
  id: string;
  note: string;
  amount: Paise;
  category: Category;
  date: IsoDate;
}

export interface Habit {
  id: string;
  name: string;
  /** 0 = Sunday ... 6 = Saturday. */
  restDays: number[];
  /** For habits that are counted, such as 8 glasses. Kept in memory until the database has them. */
  target?: number;
  unit?: string;
}

export interface HabitLog {
  habitId: string;
  date: IsoDate;
}

export interface GoalStep {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  name: string;
  steps: GoalStep[];
  savings?: { monthly: Paise; saved: Paise; target: Paise };
  habit?: { habitId: string; target: number };
}

export const MOODS = ['Rough', 'Low', 'Okay', 'Good', 'Great'] as const;
export type Mood = (typeof MOODS)[number];

export interface JournalEntry {
  date: IsoDate;
  text: string;
  mood: Mood | null;
}

/** The app keeps these limits, and the database repeats them. */
export const MAX_HABITS = 6;
/** The sample shows more, as the new design intends. The database limit follows. */
export const MAX_SAMPLE_HABITS = 12;
export const MAX_GOALS = 5;

export interface PlannerData {
  name: string;
  /** Null until the person has given a salary date and take-home pay. */
  profile: Profile | null;
  cycles: SalaryCycle[];
  tasks: Task[];
  events: PlannerEvent[];
  bills: Bill[];
  billPayments: BillPayment[];
  expenses: Expense[];
  habits: Habit[];
  habitLogs: HabitLog[];
  goals: Goal[];
  journal: JournalEntry[];
  /** Mondays of the weeks already reviewed. */
  reviewedWeeks: IsoDate[];
}

export const emptyData = (): PlannerData => ({
  name: '',
  profile: null,
  cycles: [],
  tasks: [],
  events: [],
  bills: [],
  billPayments: [],
  expenses: [],
  habits: [],
  habitLogs: [],
  goals: [],
  journal: [],
  reviewedWeeks: [],
});
