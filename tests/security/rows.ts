/** One valid row for every table, used by both the local and the live security tests. */
export type Row = Record<string, unknown>;

export interface TableCase {
  name: string;
  row: (id: Ids) => Row;
  /** A harmless change that the owner is allowed to make. */
  change: Row;
  /** What the owner may do. Everyone else may do nothing. */
  owner: { insert: boolean; update: boolean; delete: boolean };
  /** The column that identifies one row. */
  key: string;
}

/** Ids chosen by the test, so linked rows can point to each other. */
export interface Ids {
  habit: string;
  goal: string;
  step: string;
  bill: string;
  holding: string;
}

export const newIds = (): Ids => ({
  habit: crypto.randomUUID(),
  goal: crypto.randomUUID(),
  step: crypto.randomUUID(),
  bill: crypto.randomUUID(),
  holding: crypto.randomUUID(),
});

const ALL = { insert: true, update: true, delete: true };
const today = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

/** In an order where linked rows come after the rows they need. */
export const TABLES: TableCase[] = [
  {
    name: 'profiles',
    row: () => ({ name: 'Test', consent_version: 'test' }),
    change: { name: 'Changed' },
    owner: ALL,
    key: 'user_id',
  },
  {
    name: 'salary_cycles',
    row: () => ({ start_date: '2026-12-01', end_date: '2026-12-31', take_home: 8000000 }),
    change: { take_home: 1 },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'habits',
    row: (id) => ({ id: id.habit, name: 'Gym' }),
    change: { name: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'habit_logs',
    row: (id) => ({ habit_id: id.habit, log_date: '2026-12-25' }),
    change: { log_date: '2026-12-24' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'goals',
    row: (id) => ({ id: id.goal, name: 'Goa', habit_id: id.habit }),
    change: { name: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'goal_steps',
    row: (id) => ({ id: id.step, goal_id: id.goal, title: 'Book tickets' }),
    change: { done: true },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'tasks',
    row: (id) => ({ title: 'Call mom', due_date: '2026-12-25', goal_step_id: id.step }),
    change: { done: true },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'events',
    row: () => ({ title: 'Dentist', event_date: '2026-12-29', start_minute: 960, minutes: 60 }),
    change: { title: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'bills',
    row: (id) => ({
      id: id.bill,
      name: 'Rent',
      kind: 'Rent',
      amount: 2000000,
      due_day: 5,
      first_due: '2026-12-05',
    }),
    change: { amount: 1 },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'bill_payments',
    row: (id) => ({ bill_id: id.bill, due_date: '2026-12-05' }),
    change: { paid: true },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'expenses',
    row: () => ({ note: 'Lunch', amount: 45000, category: 'Food', spent_on: '2026-12-25' }),
    change: { amount: 1 },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'journal_entries',
    row: () => ({ entry_date: '2026-12-25', text: 'A good day', mood: 'Good' }),
    change: { text: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'weekly_reviews',
    row: () => ({ week_start: '2026-12-21' }),
    change: { week_start: '2026-12-14' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'habit_amounts',
    row: (id) => ({ habit_id: id.habit, log_date: '2026-12-25', amount: 5 }),
    change: { amount: 6 },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'health_logs',
    row: () => ({ kind: 'water', log_date: '2026-12-25', amount: 5 }),
    change: { amount: 6 },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'workouts',
    row: () => ({ title: 'Run', workout_date: '2026-12-25', minutes: 30 }),
    change: { title: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'meals',
    row: () => ({ meal_date: '2026-12-25', slot: 'Lunch', text: 'Rajma rice' }),
    change: { text: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'shopping_items',
    row: () => ({ title: 'Curd', aisle: 'Dairy' }),
    change: { done: true },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'chores',
    row: () => ({ title: 'Laundry', every_days: 3 }),
    change: { title: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'renewals',
    row: () => ({ title: 'Passport', renew_date: '2028-02-09' }),
    change: { title: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'people',
    row: () => ({ name: 'Priya', birthday: '12-29' }),
    change: { name: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'notes',
    row: () => ({ title: 'Private', text: 'Only mine', hue: 82 }),
    change: { text: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'library_items',
    row: () => ({ title: 'A book', kind: 'Book', place: 'Next', hue: 8 }),
    change: { title: 'Changed' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'holdings',
    row: (id) => ({
      id: id.holding,
      name: 'Index fund',
      type: 'Mutual fund',
      value: 100000,
      goal_id: id.goal,
      as_of: '2026-12-25',
    }),
    change: { value: 1 },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'holding_moves',
    row: (id) => ({
      holding_id: id.holding,
      kind: 'Put in',
      amount: 100000,
      move_date: '2026-12-25',
    }),
    change: { amount: 1 },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'bucket_plans',
    row: () => ({ monthly_spending: 4500000, years: 20, inflation: 6, growth: 10 }),
    change: { monthly_spending: 1 },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'day_plans',
    row: () => ({ wake: 420, sleep: 1380 }),
    change: { wake: 400 },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'food_choices',
    row: () => ({ diet: 'Vegan', avoid: ['Peanuts'] }),
    change: { diet: 'Vegetarian' },
    owner: ALL,
    key: 'id',
  },
  {
    name: 'activity_days',
    row: () => ({ day: today() }),
    change: { day: '2026-01-01' },
    owner: { insert: true, update: false, delete: false },
    key: 'user_id',
  },
  {
    name: 'purchases',
    row: () => ({ offer: 'lifetime', amount: 29900, razorpay_order_id: crypto.randomUUID() }),
    change: { status: 'paid' },
    owner: { insert: false, update: false, delete: false },
    key: 'id',
  },
];
