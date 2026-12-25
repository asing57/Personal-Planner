import { LifeData, MealSlot } from '../life';
import type { Row, Table } from './tables';

/** Kept per day in health_logs. Every other amount belongs to a counted habit. */
const HEALTH = ['water', 'steps', 'sleep'];

/** The tables behind health, meals, home, people, notes and library. */
export const LIFE_TABLES: Table[] = [
  {
    name: 'habit_amounts',
    key: ['user_id', 'habit_id', 'log_date'],
    // The amounts of a removed habit stay in memory until the plan is read again, for undo.
    rows: ({ habits, life }) => {
      const ids = new Set(habits.map(({ id }) => id));
      return life.amounts
        .filter(({ key }) => ids.has(key))
        .map(({ key, date, value }) => ({ habit_id: key, log_date: date, amount: value }));
    },
    parent: { table: 'habits', column: 'habit_id' },
  },
  {
    name: 'health_logs',
    key: ['user_id', 'kind', 'log_date'],
    rows: ({ life }) =>
      life.amounts
        .filter(({ key }) => HEALTH.includes(key))
        .map(({ key, date, value }) => ({ kind: key, log_date: date, amount: value })),
  },
  {
    name: 'workouts',
    key: ['id'],
    rows: ({ life }) =>
      life.workouts.map(({ id, title, date, minutes }) => ({
        id,
        title,
        workout_date: date,
        minutes,
      })),
  },
  {
    name: 'meals',
    key: ['user_id', 'meal_date', 'slot'],
    rows: ({ life }) => life.meals.map(({ date, slot, text }) => ({ meal_date: date, slot, text })),
  },
  {
    name: 'shopping_items',
    key: ['id'],
    rows: ({ life }) =>
      life.shopping.map(({ id, title, aisle, done }) => ({ id, title, aisle, done })),
  },
  {
    name: 'chores',
    key: ['id'],
    rows: ({ life }) =>
      life.chores.map(({ id, title, every, last }) => ({
        id,
        title,
        every_days: every,
        last_done: last,
      })),
  },
  {
    name: 'renewals',
    key: ['id'],
    rows: ({ life }) =>
      life.renewals.map(({ id, title, date }) => ({ id, title, renew_date: date })),
  },
  {
    name: 'people',
    key: ['id'],
    rows: ({ life }) =>
      life.people.map(({ id, name, relation, birthday, every, last }) => ({
        id,
        name,
        relation,
        birthday,
        every_days: every,
        last_spoke: last,
      })),
  },
  {
    name: 'notes',
    key: ['id'],
    rows: ({ life }) =>
      life.notes.map(({ id, title, text, hue, pinned }) => ({ id, title, text, hue, pinned })),
  },
  {
    name: 'library_items',
    key: ['id'],
    rows: ({ life }) =>
      life.shelf.map(({ id, title, by, kind, place, at, total, hue }) => ({
        id,
        title,
        made_by: by,
        kind,
        place,
        progress: at,
        total,
        hue,
      })),
  },
];

/** Turns the rows of these tables back into what the app uses. */
export function readLife(all: Record<string, Row[]>): LifeData {
  const rows = <T>(table: string) => (all[table] ?? []) as T[];
  interface Day {
    log_date: string;
    amount: number;
  }
  return {
    amounts: [
      ...rows<Day & { kind: string }>('health_logs').map((row) => ({ key: row.kind, ...of(row) })),
      ...rows<Day & { habit_id: string }>('habit_amounts').map((row) => ({
        key: row.habit_id,
        ...of(row),
      })),
    ],
    workouts: rows<{ id: string; title: string; workout_date: string; minutes: number }>(
      'workouts',
    ).map(({ id, title, workout_date, minutes }) => ({ id, title, date: workout_date, minutes })),
    meals: rows<{ meal_date: string; slot: MealSlot; text: string }>('meals').map(
      ({ meal_date, slot, text }) => ({ date: meal_date, slot, text }),
    ),
    shopping: rows<{ id: string; title: string; aisle: string; done: boolean }>(
      'shopping_items',
    ).map(({ id, title, aisle, done }) => ({ id, title, aisle, done })),
    chores: rows<{ id: string; title: string; every_days: number; last_done: string | null }>(
      'chores',
    ).map(({ id, title, every_days, last_done }) => ({
      id,
      title,
      every: every_days,
      last: last_done,
    })),
    renewals: rows<{ id: string; title: string; renew_date: string }>('renewals').map(
      ({ id, title, renew_date }) => ({ id, title, date: renew_date }),
    ),
    people: rows<{
      id: string;
      name: string;
      relation: string;
      birthday: string;
      every_days: number;
      last_spoke: string | null;
    }>('people').map(({ id, name, relation, birthday, every_days, last_spoke }) => ({
      id,
      name,
      relation,
      birthday,
      every: every_days,
      last: last_spoke,
    })),
    notes: rows<{ id: string; title: string; text: string; hue: number; pinned: boolean }>(
      'notes',
    ).map(({ id, title, text, hue, pinned }) => ({ id, title, text, hue, pinned })),
    shelf: rows<{
      id: string;
      title: string;
      made_by: string;
      kind: string;
      place: string;
      progress: number;
      total: number;
      hue: number;
    }>('library_items').map(({ id, title, made_by, kind, place, progress, total, hue }) => ({
      id,
      title,
      by: made_by,
      kind,
      place,
      at: progress,
      total,
      hue,
    })),
  };
}

const of = ({ log_date, amount }: { log_date: string; amount: number }) => ({
  date: log_date,
  value: amount,
});
