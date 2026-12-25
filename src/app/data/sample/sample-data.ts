import { addDays, IsoDate, startOfWeek, weekday } from '../../core/dates/dates';
import { cycleFor, dueDatesIn } from '../../core/money/cycle';
import { Category } from '../../core/money/kinds';
import { rupees } from '../../core/money/money';
import { lifeSample } from './life-sample';
import { Bill, BillPayment, Expense, Habit, HabitLog, Mood, PlannerData } from '../models';

const MOOD_DAYS: Mood[] = [
  'Good', 'Okay', 'Low', 'Good', 'Great', 'Good', 'Okay', 'Okay', 'Good', 'Rough', 'Okay',
  'Good', 'Great', 'Good', 'Good', 'Low', 'Okay', 'Good', 'Good', 'Great',
]; // prettier-ignore
const JOURNAL_LINES = [
  'Tea on the balcony before anyone woke up.',
  'Meetings all day. Walked home the long way to clear my head.',
  'Slept badly. Going easy on myself.',
  'Fixed the shelf that has been crooked since June.',
];

/** Made-up data placed around today's date. The amounts match test C in the spec: ₹20,500 is safe to spend. */
export function sampleData(today: IsoDate): PlannerData {
  const monday = startOfWeek(today);
  const salaryDay = 1;
  const cycle = cycleFor(today, salaryDay);
  const inCycle = (daysAgo: number): IsoDate => {
    const date = addDays(today, -daysAgo);
    return date < cycle.start ? cycle.start : date;
  };

  const bills: Bill[] = [
    { id: 'rent', name: 'House rent', kind: 'Rent', amount: rupees(20_000), dueDay: 5 },
    { id: 'sip', name: 'Mutual fund', kind: 'SIP', amount: rupees(5_000), dueDay: 7 },
    { id: 'emi', name: 'Car loan', kind: 'EMI', amount: rupees(15_000), dueDay: 10 },
    {
      id: 'card',
      name: 'Credit card',
      kind: 'Card bill',
      amount: rupees(12_000),
      alreadyLogged: { dueDate: dueDatesIn(cycle, 28)[0], amount: rupees(9_000) },
      dueDay: 28,
    },
  ];
  const billPayments: BillPayment[] = bills.flatMap((bill) =>
    dueDatesIn(cycle, bill.dueDay)
      .filter((dueDate) => dueDate < today)
      .map((dueDate) => ({ billId: bill.id, dueDate })),
  );

  const expense = (
    id: string,
    note: string,
    amount: number,
    category: Category,
    daysAgo: number,
  ): Expense => ({
    id,
    note,
    amount: rupees(amount),
    category,
    date: inCycle(daysAgo),
  });

  const gym: Habit = { id: 'gym', name: 'Gym', restDays: [0, 3] };
  const habits: Habit[] = [
    gym,
    { id: 'read', name: 'Read', restDays: [], target: 20, unit: 'pages' },
    { id: 'walk', name: 'Walk after dinner', restDays: [6] },
    { id: 'bed', name: 'In bed by 11', restDays: [6] },
    { id: 'water', name: 'Drink water', restDays: [], target: 8, unit: 'glasses' },
    { id: 'calm', name: 'Meditate', restDays: [], target: 10, unit: 'minutes' },
    { id: 'call', name: 'Call home', restDays: [1, 2, 4] },
    { id: 'guitar', name: 'Practise guitar', restDays: [0] },
  ];

  return {
    life: lifeSample(today),
    name: 'Asha',
    cycles: [],
    profile: { salaryDay, takeHome: rupees(80_000), plannedSavings: rupees(10_000) },
    tasks: [
      { id: 't1', title: 'Submit the travel claim', date: today, done: true },
      { id: 't2', title: 'Book the car service', date: today, done: false },
      { id: 't3', title: 'Send leave request to Farhan', date: today, done: false },
      { id: 't4', title: 'Ask the bank about the card fee', date: addDays(today, -1), done: false },
      { id: 't5', title: 'Order the birthday cake', date: monday, done: true },
      { id: 't6', title: 'Renew bike insurance', date: addDays(today, 1), done: false },
      { id: 't7', title: 'Compare train timings for Goa', date: addDays(monday, 8), done: false },
    ],
    events: [
      { id: 'e1', title: 'Sprint planning', date: monday, start: 600, minutes: 60 },
      { id: 'e2', title: 'Badminton', date: addDays(monday, 1), start: 1110, minutes: 60 },
      { id: 'e3', title: 'Lunch with Priya', date: addDays(monday, 2), start: 780, minutes: 60 },
      { id: 'e4', title: 'Budget review', date: addDays(monday, 4), start: 960, minutes: 45 },
      { id: 'e5', title: 'See a flat in Baner', date: addDays(monday, 5), start: 660, minutes: 90 },
      { id: 'e6', title: 'Call with parents', date: addDays(monday, 6), start: 1140, minutes: 60 },
      { id: 'e7', title: 'Dentist', date: addDays(monday, 8), start: 960, minutes: 30 },
    ],
    bills,
    billPayments,
    expenses: [
      expense('x1', 'Lunch near office', 420, 'Food', 0),
      expense('x2', 'Auto to office', 160, 'Travel', 1),
      expense('x3', 'Groceries', 1_840, 'Food', 2),
      expense('x4', 'Metro card recharge', 500, 'Travel', 4),
      expense('x5', 'Movie tickets', 780, 'Fun', 5),
      expense('x6', 'Medicines', 610, 'Health', 6),
      expense('x7', 'Dinner with friends', 990, 'Food', 6),
      expense('x8', 'Gift for Neha', 1_200, 'Shopping', 8),
    ],
    habits,
    habitLogs: [
      ...pastLogs(gym, today, 74, 9),
      ...pastLogs(habits[1], today, 24, 12),
      ...pastLogs(habits[2], today, 15, 4),
      ...pastLogs(habits[3], today, 12, 3),
      ...pastLogs(habits[4], today, 21, 6),
      ...pastLogs(habits[5], today, 34, 17),
      ...pastLogs(habits[6], today, 14, 5),
      ...pastLogs(habits[7], today, 9, 2),
      { habitId: 'gym', date: today },
      { habitId: 'calm', date: today },
      { habitId: 'call', date: today },
    ],
    goals: [
      {
        id: 'g1',
        name: 'Emergency fund',
        savings: { monthly: rupees(6_000), saved: rupees(62_000), target: rupees(150_000) },
        steps: [
          { id: 's1', title: 'Open a separate savings account', done: true },
          { id: 's2', title: 'Set an automatic transfer for payday', done: false },
        ],
      },
      {
        id: 'g2',
        name: 'Goa with college friends',
        savings: { monthly: rupees(4_000), saved: rupees(18_000), target: rupees(40_000) },
        steps: [
          { id: 's3', title: 'Agree on dates', done: true },
          { id: 's4', title: 'Book train tickets', done: false },
          { id: 's5', title: 'Reserve the stay', done: false },
        ],
      },
      {
        id: 'g3',
        name: 'Get stronger',
        habit: { habitId: 'gym', target: 150 },
        steps: [
          { id: 's6', title: 'Learn the deadlift with a trainer', done: true },
          { id: 's7', title: 'Buy proper shoes', done: false },
        ],
      },
      {
        id: 'g4',
        name: 'Finish the SQL course',
        steps: [
          { id: 's8', title: 'Joins and subqueries', done: true },
          { id: 's9', title: 'Window functions', done: false },
          { id: 's10', title: 'Final project', done: false },
        ],
      },
    ],
    journal: [
      { date: addDays(today, -1), text: 'Finished the report before lunch.', mood: 'Good' },
      { date: addDays(today, -2), text: 'Long call, but Priya made me laugh.', mood: 'Okay' },
      { date: addDays(today, -4), text: 'Cooked at home three days in a row.', mood: 'Great' },
      ...MOOD_DAYS.map((mood, index) => ({
        date: addDays(today, -5 - index),
        text: JOURNAL_LINES[index] ?? '',
        mood,
      })),
    ],
    reviewedWeeks: [],
  };
}

/** `count` past days on which the habit was done, missing one day after every `runLength`. */
function pastLogs(habit: Habit, today: IsoDate, count: number, runLength: number): HabitLog[] {
  const logs: HabitLog[] = [];
  let activeDays = 0;
  for (let date = addDays(today, -1); logs.length < count; date = addDays(date, -1)) {
    if (habit.restDays.includes(weekday(date))) continue;
    if (++activeDays % (runLength + 1) !== 0) logs.push({ habitId: habit.id, date });
  }
  return logs;
}
