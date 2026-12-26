import { FoodChoices } from '../../core/food/food';
import { BucketPlan } from '../../core/money/buckets';
import { Holding, Move } from '../../core/money/holdings';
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
  {
    name: 'holdings',
    key: ['id'],
    rows: ({ life }) =>
      life.holdings.map((item) => ({
        id: item.id,
        name: item.name,
        type: item.type,
        provider: item.provider,
        ending: item.ending,
        value: item.value,
        invested: item.invested,
        rate: item.rate,
        start_date: item.start,
        matures_on: item.matures,
        units: item.units,
        unit_price: item.price,
        notes: item.notes,
        goal_id: item.goalId,
        bucket: item.bucket,
        closed: item.closed,
        as_of: item.asOf,
      })),
  },
  {
    name: 'holding_moves',
    key: ['id'],
    rows: ({ life }) =>
      life.moves.map(({ id, holdingId, kind, amount, date }) => ({
        id,
        holding_id: holdingId,
        kind,
        amount,
        move_date: date,
      })),
    parent: { table: 'holdings', column: 'holding_id' },
  },
  {
    name: 'bucket_plans',
    key: ['user_id', 'plan'],
    rows: ({ life }) =>
      life.buckets.map(({ monthly, ...plan }) => ({
        plan: 'main',
        monthly_spending: monthly,
        multiple: plan.multiple,
        stage: plan.stage,
        years: plan.years,
        inflation: plan.inflation,
        growth: plan.growth,
        contribution: plan.contribution,
      })),
  },
  {
    name: 'day_plans',
    key: ['user_id', 'plan'],
    rows: ({ life }) =>
      life.routine.map(({ wake, sleep, workStart, workEnd, workout, meals, cutOff }) => ({
        plan: 'main',
        wake,
        sleep,
        work_start: workStart,
        work_end: workEnd,
        workout,
        breakfast: meals.Breakfast,
        lunch: meals.Lunch,
        snack: meals.Snack,
        dinner: meals.Dinner,
        cut_off: cutOff,
      })),
  },
  {
    name: 'food_choices',
    key: ['user_id', 'plan'],
    rows: ({ life }) => life.food.map(({ diet, avoid }) => ({ plan: 'main', diet, avoid })),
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
    holdings: rows<
      Omit<Holding, 'start' | 'matures' | 'price' | 'goalId' | 'asOf'> & {
        start_date: string | null;
        matures_on: string | null;
        unit_price: number | null;
        goal_id: string | null;
        as_of: string;
      }
    >('holdings').map((row) => ({
      id: row.id,
      name: row.name,
      type: row.type,
      provider: row.provider,
      ending: row.ending,
      value: row.value,
      invested: row.invested,
      rate: row.rate,
      start: row.start_date,
      matures: row.matures_on,
      units: row.units,
      price: row.unit_price,
      notes: row.notes,
      goalId: row.goal_id,
      bucket: row.bucket,
      closed: row.closed,
      asOf: row.as_of,
    })),
    moves: rows<{
      id: string;
      holding_id: string;
      kind: Move['kind'];
      amount: number;
      move_date: string;
    }>('holding_moves').map(({ id, holding_id, kind, amount, move_date }) => ({
      id,
      holdingId: holding_id,
      kind,
      amount,
      date: move_date,
    })),
    buckets: rows<Omit<BucketPlan, 'monthly'> & { monthly_spending: number }>('bucket_plans').map(
      (row) => ({
        monthly: row.monthly_spending,
        multiple: row.multiple,
        stage: row.stage,
        years: row.years,
        inflation: row.inflation,
        growth: row.growth,
        contribution: row.contribution,
      }),
    ),
    routine: rows<Record<(typeof TIMES)[number], number | null> & { wake: number; sleep: number }>(
      'day_plans',
    ).map((row) => ({
      wake: row.wake,
      sleep: row.sleep,
      workStart: row.work_start,
      workEnd: row.work_end,
      workout: row.workout,
      meals: {
        Breakfast: row.breakfast,
        Lunch: row.lunch,
        Snack: row.snack,
        Dinner: row.dinner,
      },
      cutOff: row.cut_off,
    })),
    food: rows<FoodChoices>('food_choices').map(({ diet, avoid }) => ({ diet, avoid })),
  };
}

const TIMES = [
  'work_start', 'work_end', 'workout', 'breakfast', 'lunch', 'snack', 'dinner', 'cut_off',
] as const; // prettier-ignore

const of = ({ log_date, amount }: { log_date: string; amount: number }) => ({
  date: log_date,
  value: amount,
});
