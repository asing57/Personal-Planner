import { IsoDate } from '../core/dates/dates';
import { Paise } from '../core/money/money';

export interface Profile {
  name: string;
  /** Day of the month, 1-31. */
  salaryDay: number;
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

export interface Bill {
  id: string;
  name: string;
  kind: 'Rent' | 'EMI' | 'SIP' | 'Card bill' | 'Bill';
  amount: Paise;
  /** Day of the month, 1-31. */
  dueDay: number;
  /** Card bills only: the part already logged in this app. */
  alreadyLogged?: Paise;
}

export interface BillPayment {
  billId: string;
  dueDate: IsoDate;
}

export const CATEGORIES = ['Food', 'Travel', 'Shopping', 'Health', 'Fun', 'Home', 'Other'] as const;
export type Category = (typeof CATEGORIES)[number];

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

export interface PlannerData {
  profile: Profile | null;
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
  profile: null,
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
