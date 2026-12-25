import { Mood, PlannerData } from '../models';
import { BillKind, Category } from '../../core/money/kinds';
import { LIFE_TABLES, readLife } from './life-tables';

export type Row = Record<string, unknown>;

/** How one kind of planner data is kept in one database table. */
export interface Table {
  name: string;
  /** The columns that identify a row, used to add or change it in one step. */
  key: string[];
  rows: (data: PlannerData) => Row[];
  /** Rows of this table disappear by themselves when their parent row is deleted. */
  parent?: { table: string; column: string };
}

/** One step of saving. Steps run in order, so linked rows always find each other. */
export type Step =
  | { table: string; action: 'put'; key: string[]; rows: Row[] }
  | { table: string; action: 'delete'; rows: Row[] };

/** Parents come before the tables that point to them. */
export const TABLES: Table[] = [
  {
    name: 'salary_cycles',
    key: ['user_id', 'start_date'],
    rows: ({ cycles }) =>
      cycles.map((cycle) => ({
        start_date: cycle.start,
        end_date: cycle.end,
        take_home: cycle.takeHome,
        planned_savings: cycle.plannedSavings,
      })),
  },
  {
    name: 'habits',
    key: ['id'],
    rows: ({ habits }) =>
      habits.map(({ id, name, restDays, target, unit }) => ({
        id,
        name,
        rest_days: restDays,
        target: target ?? null,
        unit: target ? unit : null,
      })),
  },
  {
    name: 'habit_logs',
    key: ['user_id', 'habit_id', 'log_date'],
    rows: ({ habitLogs }) =>
      habitLogs.map(({ habitId, date }) => ({ habit_id: habitId, log_date: date })),
    parent: { table: 'habits', column: 'habit_id' },
  },
  {
    name: 'goals',
    key: ['id'],
    rows: ({ goals }) =>
      goals.map(({ id, name, savings, habit }) => ({
        id,
        name,
        monthly_amount: savings?.monthly ?? null,
        saved_amount: savings?.saved ?? 0,
        target_amount: savings?.target ?? null,
        habit_id: habit?.habitId ?? null,
        habit_target: habit?.target ?? null,
      })),
  },
  {
    name: 'goal_steps',
    key: ['id'],
    rows: ({ goals }) =>
      goals.flatMap((goal) =>
        goal.steps.map(({ id, title, done }, position) => ({
          id,
          goal_id: goal.id,
          title,
          done,
          position,
        })),
      ),
    parent: { table: 'goals', column: 'goal_id' },
  },
  {
    name: 'tasks',
    key: ['id'],
    rows: ({ tasks }) =>
      tasks.map(({ id, title, date, done }) => ({ id, title, due_date: date, done })),
  },
  {
    name: 'events',
    key: ['id'],
    rows: ({ events }) =>
      events.map(({ id, title, date, start, minutes }) => ({
        id,
        title,
        event_date: date,
        start_minute: start,
        minutes,
      })),
  },
  {
    name: 'bills',
    key: ['id'],
    rows: ({ bills }) =>
      bills.map(({ id, name, kind, amount, dueDay, firstDue }) => ({
        id,
        name,
        kind,
        amount,
        due_day: dueDay,
        first_due: firstDue ?? '2000-01-01',
      })),
  },
  {
    name: 'bill_payments',
    key: ['user_id', 'bill_id', 'due_date'],
    rows: ({ bills, billPayments }) => {
      const rows = new Map<string, Row>();
      const row = (bill_id: string, due_date: string): Row => {
        const key = `${bill_id} ${due_date}`;
        if (!rows.has(key)) rows.set(key, { bill_id, due_date, paid: false, already_logged: 0 });
        return rows.get(key)!;
      };
      for (const { billId, dueDate } of billPayments) row(billId, dueDate)['paid'] = true;
      for (const { id, alreadyLogged } of bills)
        if (alreadyLogged) row(id, alreadyLogged.dueDate)['already_logged'] = alreadyLogged.amount;
      return [...rows.values()];
    },
    parent: { table: 'bills', column: 'bill_id' },
  },
  {
    name: 'expenses',
    key: ['id'],
    rows: ({ expenses }) =>
      expenses.map(({ id, note, amount, category, date }) => ({
        id,
        note,
        amount,
        category,
        spent_on: date,
      })),
  },
  {
    name: 'journal_entries',
    key: ['user_id', 'entry_date'],
    rows: ({ journal }) =>
      journal.map(({ date, text, mood }) => ({ entry_date: date, text, mood })),
  },
  {
    name: 'weekly_reviews',
    key: ['user_id', 'week_start'],
    rows: ({ reviewedWeeks }) => reviewedWeeks.map((week_start) => ({ week_start })),
  },
  ...LIFE_TABLES,
];

const keyOf = (row: Row, key: string[]): string => key.map((column) => row[column]).join(' ');

/** What must change in the database to go from one version of the plan to another. */
export function stepsBetween(before: PlannerData, after: PlannerData): Step[] {
  const puts: Step[] = [];
  const deletes: Step[] = [];
  const kept = new Map<string, Set<unknown>>();
  for (const { name, key, rows, parent } of TABLES) {
    const old = new Map(rows(before).map((row) => [keyOf(row, key), row]));
    const now = rows(after);
    const keys = new Set(now.map((row) => keyOf(row, key)));
    kept.set(name, new Set(now.map((row) => row['id'])));

    const changed = now.filter(
      (row) => JSON.stringify(old.get(keyOf(row, key))) !== JSON.stringify(row),
    );
    if (changed.length) puts.push({ table: name, action: 'put', key, rows: changed });

    const gone = [...old]
      .filter(
        ([id, row]) =>
          !keys.has(id) && (!parent || kept.get(parent.table)!.has(row[parent.column])),
      )
      .map(([, row]) =>
        Object.fromEntries(key.filter((column) => column !== 'user_id').map((c) => [c, row[c]])),
      );
    if (gone.length) deletes.unshift({ table: name, action: 'delete', rows: gone });
  }
  // Deleting first keeps the plan inside the limits, for example when one habit replaces another.
  return [...deletes, ...puts];
}

/** The columns of the profile that planner data owns. Consent is kept by the account screens. */
export const profileRow = ({ name, profile }: PlannerData): Row => ({
  name,
  salary_day: profile?.salaryDay ?? null,
  take_home: profile?.takeHome ?? null,
  planned_savings: profile?.plannedSavings ?? 0,
});

/** Turns what the database returned back into a plan. */
export function readRows(profile: Row | null, all: Record<string, Row[]>): PlannerData {
  const rows = <T>(table: string) => (all[table] ?? []) as T[];
  const payments = rows<{
    bill_id: string;
    due_date: string;
    paid: boolean;
    already_logged: number;
  }>('bill_payments');
  const steps = rows<{
    id: string;
    goal_id: string;
    title: string;
    done: boolean;
    position: number;
  }>('goal_steps').sort((a, b) => a.position - b.position);
  const pay = profile as {
    name: string;
    salary_day: number | null;
    take_home: number | null;
    planned_savings: number;
  } | null;
  return {
    name: pay?.name ?? '',
    profile:
      pay && pay.salary_day !== null && pay.take_home !== null
        ? {
            salaryDay: pay.salary_day,
            takeHome: pay.take_home,
            plannedSavings: pay.planned_savings,
          }
        : null,
    cycles: rows<{
      start_date: string;
      end_date: string;
      take_home: number;
      planned_savings: number;
    }>('salary_cycles').map((row) => ({
      start: row.start_date,
      end: row.end_date,
      takeHome: row.take_home,
      plannedSavings: row.planned_savings,
    })),
    tasks: rows<{ id: string; title: string; due_date: string; done: boolean }>('tasks').map(
      ({ id, title, due_date, done }) => ({ id, title, date: due_date, done }),
    ),
    events: rows<{
      id: string;
      title: string;
      event_date: string;
      start_minute: number;
      minutes: number;
    }>('events').map(({ id, title, event_date, start_minute, minutes }) => ({
      id,
      title,
      date: event_date,
      start: start_minute,
      minutes,
    })),
    bills: rows<{
      id: string;
      name: string;
      kind: BillKind;
      amount: number;
      due_day: number;
      first_due: string;
    }>('bills').map(({ id, name, kind, amount, due_day, first_due }) => {
      // Only the newest amount already logged matters: older ones belong to finished cycles.
      const logged = payments
        .filter((payment) => payment.bill_id === id && payment.already_logged > 0)
        .sort((a, b) => b.due_date.localeCompare(a.due_date))[0];
      return {
        id,
        name,
        kind,
        amount,
        dueDay: due_day,
        firstDue: first_due,
        ...(logged && {
          alreadyLogged: { dueDate: logged.due_date, amount: logged.already_logged },
        }),
      };
    }),
    billPayments: payments
      .filter((payment) => payment.paid)
      .map(({ bill_id, due_date }) => ({ billId: bill_id, dueDate: due_date })),
    expenses: rows<{
      id: string;
      note: string;
      amount: number;
      category: Category;
      spent_on: string;
    }>('expenses').map(({ id, note, amount, category, spent_on }) => ({
      id,
      note,
      amount,
      category,
      date: spent_on,
    })),
    habits: rows<{
      id: string;
      name: string;
      rest_days: number[];
      target?: number | null;
      unit?: string | null;
    }>('habits').map(({ id, name, rest_days, target, unit }) => ({
      id,
      name,
      restDays: rest_days,
      ...(target && unit && { target, unit }),
    })),
    habitLogs: rows<{ habit_id: string; log_date: string }>('habit_logs').map(
      ({ habit_id, log_date }) => ({ habitId: habit_id, date: log_date }),
    ),
    goals: rows<{
      id: string;
      name: string;
      monthly_amount: number | null;
      saved_amount: number;
      target_amount: number | null;
      habit_id: string | null;
      habit_target: number | null;
    }>('goals').map((row) => ({
      id: row.id,
      name: row.name,
      steps: steps
        .filter((step) => step.goal_id === row.id)
        .map(({ id, title, done }) => ({ id, title, done })),
      ...(row.target_amount !== null && {
        savings: {
          monthly: row.monthly_amount ?? 0,
          saved: row.saved_amount,
          target: row.target_amount,
        },
      }),
      ...(row.habit_id !== null &&
        row.habit_target !== null && {
          habit: { habitId: row.habit_id, target: row.habit_target },
        }),
    })),
    journal: rows<{ entry_date: string; text: string; mood: Mood | null }>('journal_entries').map(
      ({ entry_date, text, mood }) => ({ date: entry_date, text, mood }),
    ),
    reviewedWeeks: rows<{ week_start: string }>('weekly_reviews').map((row) => row.week_start),
    life: readLife(all),
  };
}
