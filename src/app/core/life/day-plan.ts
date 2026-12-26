/**
 * A person's usual day, and times for four meals that fit it. Plain arithmetic on the hours they
 * gave: no health claims. Times are minutes after midnight; a day may run past midnight.
 */
export const DAY = 1440;
export const SLOTS = ['Breakfast', 'Lunch', 'Snack', 'Dinner'] as const;
export type Slot = (typeof SLOTS)[number];

export interface DayPlan {
  wake: number;
  sleep: number;
  /** Both, or neither. */
  workStart: number | null;
  workEnd: number | null;
  workout: number | null;
  /** Only the times the person chose. The others follow the day. */
  meals: Record<Slot, number | null>;
  /** Hours before sleep for the last tea or coffee. The person's own rule. */
  cutOff: number | null;
}

export const newDay = (): DayPlan => ({
  wake: 420,
  sleep: 1380,
  workStart: null,
  workEnd: null,
  workout: null,
  meals: { Breakfast: null, Lunch: null, Snack: null, Dinner: null },
  cutOff: null,
});

const wrap = (minutes: number): number => ((minutes % DAY) + DAY) % DAY;
const quarter = (minutes: number): number => Math.round(minutes / 15) * 15;
/** Minutes since waking, so a night shift counts forward like any other day. */
export const sinceWaking = (plan: DayPlan, time: number): number => wrap(time - plan.wake);
export const awakeFor = (plan: DayPlan): number => sinceWaking(plan, plan.sleep);
/** True for a time that falls on the next calendar date. */
export const isNextDay = (plan: DayPlan, time: number): boolean => time < plan.wake;

/** What must be corrected, or nothing. */
export function dayProblem(plan: DayPlan): string {
  const awake = awakeFor(plan);
  if (awake < 480 || awake > 1320)
    return 'Check when you wake up and sleep. There should be 8 to 22 hours between them.';
  if ((plan.workStart === null) !== (plan.workEnd === null))
    return 'Write when work starts and when it ends, or leave both empty.';
  if (plan.workStart !== null && plan.workStart === plan.workEnd)
    return 'Work cannot start and end at the same time.';
  if (plan.workout !== null && sinceWaking(plan, plan.workout) > awake)
    return 'Your workout is at a time when you are asleep.';
  for (const slot of SLOTS) {
    const time = plan.meals[slot];
    if (time !== null && sinceWaking(plan, time) > awake)
      return `${slot} is at a time when you are asleep.`;
  }
  if (plan.cutOff !== null && plan.cutOff * 60 >= awake)
    return 'Your last tea or coffee would be before you wake up. Choose fewer hours.';
  return '';
}

/** Breakfast an hour after waking, dinner three hours before sleep, the others spread between. */
export function suggestedMeals(plan: DayPlan): Record<Slot, number> {
  const awake = awakeFor(plan);
  let first = 60;
  if (plan.workStart !== null) {
    // Before leaving for work, when work starts soon after waking.
    const work = sinceWaking(plan, plan.workStart);
    if (work >= 45 && work < 90) first = work - 30;
  }
  const dinner = awake - 180;
  const span = dinner - first;
  const at = [first, first + span * 0.42, first + span * 0.71, dinner].map(quarter);
  if (plan.workout !== null) {
    const start = sinceWaking(plan, plan.workout);
    for (let i = 0; i < at.length; i++) {
      // Not in the hour before a workout, nor during it.
      if (at[i] <= start - 60 || at[i] >= start + 60) continue;
      const after = i ? at[i - 1] + 60 : 15;
      const before = i < 3 ? at[i + 1] - 60 : awake - 60;
      const free = [start + 60, start - 75].map(quarter).find((t) => t >= after && t <= before);
      if (free !== undefined) at[i] = free;
    }
  }
  return Object.fromEntries(SLOTS.map((slot, i) => [slot, wrap(plan.wake + at[i])])) as Record<
    Slot,
    number
  >;
}

export function mealTimes(plan: DayPlan): Record<Slot, number> {
  const suggested = suggestedMeals(plan);
  return Object.fromEntries(
    SLOTS.map((slot) => [slot, plan.meals[slot] ?? suggested[slot]]),
  ) as Record<Slot, number>;
}

export const lastCoffee = (plan: DayPlan): number | null =>
  plan.cutOff === null ? null : wrap(plan.sleep - plan.cutOff * 60);

export interface Moment {
  name: string;
  time: number;
  meal: boolean;
}
/** The whole day in order, from waking to sleep. */
export function dayInOrder(plan: DayPlan): Moment[] {
  const times = mealTimes(plan);
  const awake = awakeFor(plan);
  const between: Moment[] = [
    ...SLOTS.map((slot) => ({ name: slot, time: times[slot], meal: true })),
    { name: 'Workout', time: plan.workout, meal: false },
    { name: 'Work starts', time: plan.workStart, meal: false },
    { name: 'Work ends', time: plan.workEnd, meal: false },
    { name: 'Last tea or coffee', time: lastCoffee(plan), meal: false },
  ].filter((item): item is Moment => item.time !== null && sinceWaking(plan, item.time) <= awake);
  between.sort((a, b) => sinceWaking(plan, a.time) - sinceWaking(plan, b.time));
  return [
    { name: 'Wake up', time: plan.wake, meal: false },
    ...between,
    { name: 'Sleep', time: plan.sleep, meal: false },
  ];
}

/** Whether a meal of today is already over at this time of day. */
export function isOver(plan: DayPlan, slot: Slot, now: number): boolean {
  return now >= plan.wake && sinceWaking(plan, mealTimes(plan)[slot]) < now - plan.wake;
}

/** "07:30" from a time box, or null when it is empty. */
export const readTime = (text: string): number | null => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(text);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};
export const writeTime = (minutes: number | null): string =>
  minutes === null
    ? ''
    : `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
