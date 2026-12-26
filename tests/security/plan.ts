import { LifeData } from '../../src/app/data/life';
import { Goal, PlannerData } from '../../src/app/data/models';
import { sampleData } from '../../src/app/data/sample/sample-data';

/** The sample uses short ids. The database needs real ones. */
function withRealIds(data: PlannerData): PlannerData {
  let text = JSON.stringify(data);
  const { workouts, shopping, chores, renewals, people, notes, shelf, holdings, moves } = data.life;
  const ids = new Set(
    [
      ...[data.tasks, data.events, data.bills, data.expenses, data.habits, data.goals],
      ...[workouts, shopping, chores, renewals, people, notes, shelf, holdings, moves],
    ]
      .flat()
      .map(({ id }) => id)
      .concat(data.goals.flatMap((goal) => goal.steps.map(({ id }) => id))),
  );
  for (const id of ids) text = text.replaceAll(`"${id}"`, `"${crypto.randomUUID()}"`);
  return JSON.parse(text) as PlannerData;
}

/** The clock of the test database is too coarse to order rows that are added together. */
export const sorted = (data: PlannerData) => {
  // The order of the fields does not matter either.
  const text = (item: unknown) => JSON.stringify(Object.entries(item as object).sort());
  const by = <T>(items: T[]) => [...items].sort((a, b) => (text(a) < text(b) ? -1 : 1));
  return {
    ...data,
    bills: by(data.bills.map((bill) => ({ firstDue: '2000-01-01', ...bill }))),
    habitLogs: by(data.habitLogs),
    tasks: by(data.tasks),
    events: by(data.events),
    expenses: by(data.expenses),
    habits: by(data.habits),
    billPayments: by(data.billPayments),
    journal: by(data.journal),
    goals: by(data.goals.map((goal) => JSON.parse(JSON.stringify(goal)) as Goal)),
    life: Object.fromEntries(
      Object.entries(data.life).map(([name, items]) => [name, by(items as unknown[])]),
    ) as unknown as LifeData,
  };
};

const sample = sampleData('2026-12-25');
export const fullPlan = () =>
  withRealIds({
    ...sample,
    cycles: [
      { start: '2026-12-01', end: '2026-12-31', takeHome: 8_000_000, plannedSavings: 1_000_000 },
    ],
    journal: [{ date: '2026-12-25', text: 'A good day', mood: 'Good' }],
    reviewedWeeks: ['2026-12-21'],
  });
