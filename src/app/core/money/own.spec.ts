import { bucketFunds, bucketTargets, buildUp, monthsCovered, newPlan, replay } from './buckets';
import { grow } from './growth';
import { afterMove, byType, Holding, isStale, maturing, totalsOf, yearlyReturn } from './holdings';
import { formatShort, rupees } from './money';

const TODAY = '2026-12-25';
const holding = (change: Partial<Holding>): Holding => ({
  id: 'x', name: 'Something', type: 'Other', provider: '', ending: '', value: 0, invested: null,
  rate: null, start: null, matures: null, units: null, price: null, notes: '', goalId: null,
  bucket: null, closed: false, asOf: TODAY, ...change,
}); // prettier-ignore

describe('what I own', () => {
  it('adds up value and gain, and never guesses a missing cost', () => {
    const items = [
      holding({ value: 1200, invested: 1000 }),
      holding({ value: 900, invested: 1000 }),
      holding({ value: 5000 }),
    ];
    expect(totalsOf(items)).toEqual({ value: 7100, gain: 100, percent: 5, unknown: 1 });
    expect(totalsOf([holding({ value: 5 })])).toMatchObject({ gain: null, percent: null });
    // A gift that cost nothing has a gain, but no percentage.
    expect(totalsOf([holding({ value: 5, invested: 0 })])).toMatchObject({
      gain: 5,
      percent: null,
    });
  });
  it('splits by type, the largest first', () => {
    const items = [
      holding({ type: 'Gold', value: 100 }),
      holding({ type: 'Stocks', value: 100 }),
      holding({ type: 'Stocks', value: 200 }),
    ];
    expect(byType(items).map(({ type, value, share }) => [type, value, share])).toEqual([
      ['Stocks', 300, 75],
      ['Gold', 100, 25],
    ]);
    expect(byType([holding({ value: 0 })])[0].share).toBe(0);
  });
  it('lists what matures soon or has matured, but not what is closed', () => {
    const items = [
      holding({ id: 'late', matures: '2027-03-01' }),
      holding({ id: 'soon', matures: '2027-01-24' }),
      holding({ id: 'past', matures: '2026-12-20' }),
      holding({ id: 'closed', matures: '2026-12-26', closed: true }),
    ];
    expect(maturing(items, TODAY, 30).map(({ id }) => id)).toEqual(['past', 'soon']);
  });
  it('knows when a value is old', () => {
    expect(isStale(holding({ asOf: '2026-09-26' }), TODAY)).toBe(false);
    expect(isStale(holding({ asOf: '2026-09-25' }), TODAY)).toBe(true);
  });
  it('changes the value after a move, never below zero', () => {
    expect(afterMove(100, 'Put in', 50)).toBe(150);
    expect(afterMove(100, 'Income', 50)).toBe(100);
    expect(afterMove(100, 'Took out', 150)).toBe(0);
  });
});

describe('yearly return', () => {
  const into = (date: string, amount: number) => ({ kind: 'Put in' as const, date, amount });
  it('finds a known return', () =>
    expect(yearlyReturn([into('2021-01-01', 1000)], 1100, '2022-01-01')).toBeCloseTo(10, 6));
  it('finds a loss, and counts income', () => {
    expect(yearlyReturn([into('2021-01-01', 1000)], 900, '2022-01-01')).toBeCloseTo(-10, 6);
    const income = { kind: 'Income' as const, date: '2022-01-01', amount: 100 };
    expect(yearlyReturn([into('2021-01-01', 1000), income], 1000, '2022-01-01')).toBeCloseTo(10, 6);
  });
  it('says nothing without history, or when there could be two answers', () => {
    expect(yearlyReturn([], 1100, TODAY)).toBeNull();
    expect(yearlyReturn([into(TODAY, 1000)], 1100, TODAY)).toBeNull();
    const out = { kind: 'Took out' as const, date: '2021-01-01', amount: 500 };
    const moves = [into('2020-01-01', 1000), out, into('2022-01-01', 100)];
    expect(yearlyReturn(moves, 900, '2023-01-01')).toBeNull();
  });
});

describe('SIP calculator', () => {
  it('adds up plainly without growth', () => {
    const rows = grow({ start: 1000, monthly: 100, rate: 0, years: 2, inflation: 0 });
    expect(rows).toHaveLength(3);
    expect(rows[2]).toEqual({ year: 2, invested: 3400, value: 3400, today: 3400 });
  });
  it('uses the yearly rate as it is written, and takes inflation off', () => {
    const rows = grow({ start: rupees(100), monthly: 0, rate: 10, years: 1, inflation: 10 });
    expect(rows[1]).toMatchObject({ value: rupees(110), today: rupees(100) });
  });
});

describe('four buckets', () => {
  const lakh = rupees(100_000);
  it('splits 25 or 30 years of spending', () => {
    expect(bucketTargets(lakh, 25)).toEqual([36, 60, 60, 144].map((n) => n * lakh));
    expect(bucketTargets(lakh, 30)).toEqual([36, 60, 60, 204].map((n) => n * lakh));
  });
  it('leaves out closed things and things meant for a goal', () =>
    expect(
      bucketFunds([
        holding({ bucket: 1, value: 5 }),
        holding({ bucket: 1, value: 7, goalId: 'g' }),
        holding({ bucket: 4, value: 9, closed: true }),
        holding({ bucket: 3, value: 2 }),
      ]),
    ).toEqual([5, 0, 2, 0]));
  it('works out the monthly amount without growth', () => {
    const plan = { ...newPlan(rupees(1000)), inflation: 0, growth: 0 };
    const sum = buildUp(plan, rupees(100_000));
    expect(sum.target).toBe(rupees(300_000));
    expect(sum.needed).toBe(Math.round(rupees(200_000) / 120));
    expect(sum.reached).toBe(rupees(100_000));
  });
  it('needs nothing more when there is enough', () =>
    expect(buildUp(newPlan(100), rupees(1_000_000)).needed).toBe(0));
  it('counts months covered by the first three', () =>
    expect(monthsCovered([10, 20, 30, 999], 10)).toBe(6));
  it('replays the years as the earlier app did', () => {
    const plan = { monthly: lakh, multiple: 25 as const, inflation: 6 };
    const all = replay(plan, 2000, 26, 6);
    expect(Math.abs(all.left - rupees(269_890_017.82))).toBeLessThan(200);
    expect(all.short).toBe(0);
    expect(all.rows.filter((row) => row.refilled)).toHaveLength(1);
    const crash = replay(plan, 2008, 13, 6);
    expect(Math.abs(crash.left - rupees(42_820_709.36))).toBeLessThan(200);
  });
  it('stops at the last known year', () =>
    expect(replay({ monthly: 1, multiple: 25, inflation: 6 }, 2024, 10, 6).rows).toHaveLength(2));
});

describe('short amounts', () => {
  it.each([
    [62_000, '₹62,000'],
    [100_000, '₹1 lakh'],
    [3_650_000, '₹36.5 lakh'],
    [9_999_999, '₹1 crore'],
    [14_400_000, '₹1.44 crore'],
    [-250_000, '−₹2.5 lakh'],
  ])('%d is %s', (amount, text) => expect(formatShort(rupees(amount))).toBe(text));
});
