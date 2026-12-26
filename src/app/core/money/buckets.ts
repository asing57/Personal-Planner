import { monthlyRate } from './growth';
import { BucketNumber, Holding, valueOf } from './holdings';
import { Paise } from './money';

/**
 * Four buckets: money for later, split by when it is needed. A way of thinking that the person
 * chose, not advice. Ported from the owner's earlier app, with its test figures.
 */
export const BUCKETS: readonly {
  bucket: BucketNumber;
  name: string;
  when: string;
  kept: string;
}[] = [
  { bucket: 1, name: 'Safety', when: 'Years 1 to 3', kept: 'FDs and bonds' },
  { bucket: 2, name: 'Regular income', when: 'Years 4 to 8', kept: 'FDs and bonds' },
  { bucket: 3, name: 'Balanced growth', when: 'Years 9 to 13', kept: 'hybrid funds' },
  { bucket: 4, name: 'Long-term growth', when: 'After year 13', kept: 'equity' },
];

export interface BucketPlan {
  /** What the household spends in a month. */
  monthly: Paise;
  /** The goal, as a number of years of spending. */
  multiple: 25 | 30;
  stage: 'build' | 'use';
  years: number;
  /** Percent a year. */
  inflation: number;
  growth: number;
  /** Added every month from now on. */
  contribution: Paise;
}

export const newPlan = (monthly: Paise): BucketPlan => ({
  monthly,
  multiple: 25,
  stage: 'build',
  years: 10,
  inflation: 6,
  growth: 8,
  contribution: 0,
});

export const bucketTargets = (monthly: Paise, multiple: number): Paise[] =>
  [3, 5, 5, multiple - 13].map((years) => monthly * 12 * years);

/** What is set aside in each bucket. Something meant for a goal is not counted twice. */
export const bucketFunds = (holdings: readonly Holding[]): Paise[] =>
  BUCKETS.map(({ bucket }) =>
    valueOf(holdings.filter((item) => !item.closed && !item.goalId && item.bucket === bucket)),
  );

/** What is still needed each month to reach the goal in time, when the assumptions hold. */
export function buildUp(plan: BucketPlan, have: Paise) {
  const months = plan.years * 12;
  const rate = monthlyRate(plan.growth);
  const target = plan.monthly * 12 * plan.multiple * (1 + plan.inflation / 100) ** plan.years;
  const factor = rate === 0 ? months : ((1 + rate) ** months - 1) / rate;
  const grown = have * (1 + rate) ** months;
  return {
    target: Math.round(target),
    needed: Math.round(Math.max(0, (target - grown) / factor)),
    reached: Math.round(grown + plan.contribution * factor),
  };
}

/** Months of today's spending in the first three buckets, without growth or inflation. */
export const monthsCovered = (funds: readonly Paise[], monthly: Paise): number =>
  monthly ? (funds[0] + funds[1] + funds[2]) / monthly : 0;

/** Nifty 50 with dividends, percent for each calendar year from 2000. Rounded, as published. */
export const NIFTY = [
  -13.36, -15.05, 5.34, 76.61, 13.04, 38.63, 41.9, 56.8, -51.27, 77.59, 19.22, -23.81, 29.43, 8.07,
  32.9, -3.01, 4.39, 30.27, 4.64, 13.48, 16.14, 25.59, 5.69, 21.3, 10.09, 11.88,
];
export const FIRST_YEAR = 2000;
export const LAST_YEAR = FIRST_YEAR + NIFTY.length - 1;
/** Three, five and five years. Then the first three buckets are filled again. */
const ROUND = 13;

export interface ReplayYear {
  year: number;
  spent: Paise;
  left: Paise;
  short: Paise;
  /** Growth money had to be sold because the other buckets were empty. */
  early: boolean;
  refilled: boolean;
}

/** Lives through past years, starting with full buckets and spending at the end of each year. */
export function replay(
  { monthly, multiple, inflation }: Pick<BucketPlan, 'monthly' | 'multiple' | 'inflation'>,
  from: number,
  years: number,
  debt: number,
) {
  let buckets = bucketTargets(monthly, multiple) as number[];
  const total = () => buckets.reduce((a, b) => a + b, 0);
  const need = (t: number) => monthly * 12 * (1 + inflation / 100) ** t;
  const rows: ReplayYear[] = [];
  for (let t = 0; t < years && from + t <= LAST_YEAR; t++) {
    const equity = NIFTY[from - FIRST_YEAR + t] / 100;
    const safe = debt / 100;
    const rates = [safe, safe, (equity + safe) / 2, equity];
    buckets = buckets.map((value, i) => value * (1 + rates[i]));

    const turn = t % ROUND < 3 ? 0 : t % ROUND < 8 ? 1 : 2;
    let left = need(t);
    let early = false;
    for (const i of [turn, ...[0, 1, 2, 3].filter((other) => other !== turn)]) {
      const taken = Math.min(buckets[i], left);
      buckets[i] -= taken;
      left -= taken;
      if (i === 3 && taken > 0) early = true;
    }

    const have = total();
    const refilled = (t + 1) % ROUND === 0 && t + 1 < years;
    if (refilled) {
      const next = need(t + 1);
      const scale = Math.min(1, have / (ROUND * next));
      buckets = [3, 5, 5].map((part) => part * next * scale);
      buckets.push(Math.max(0, have - ROUND * next));
    }
    rows.push({
      year: from + t,
      spent: Math.round(need(t) - left),
      left: Math.round(have),
      short: Math.round(left),
      early,
      refilled,
    });
  }
  const add = (key: 'spent' | 'short') => rows.reduce((sum, row) => sum + row[key], 0);
  return { rows, left: Math.round(total()), spent: add('spent'), short: add('short') };
}
