import {
  addDays,
  dateInMonth,
  daysBetween,
  formatTime,
  relativeDate,
  startOfWeek,
  todayInIndia,
} from './dates/dates';
import { streak } from './habits/streak';
import { cycleFor, dueDatesIn } from './money/cycle';
import { formatPaise, parseRupees, rupees } from './money/money';
import { safeToSpend } from './money/safe-to-spend';

const caseA = {
  takeHome: rupees(80_000),
  fixedPayments: [rupees(20_000), rupees(15_000), rupees(5_000)].map((amount) => ({ amount })),
  plannedSavings: rupees(10_000),
  expenses: [rupees(6_500)],
};

describe('safe to spend', () => {
  it('A: subtracts fixed payments, savings and expenses', () => {
    expect(safeToSpend(caseA).amount).toBe(rupees(23_500));
  });
  it('C: subtracts only the part of a card bill that was not logged', () => {
    const card = { amount: rupees(12_000), alreadyLogged: rupees(9_000) };
    expect(safeToSpend({ ...caseA, fixedPayments: [...caseA.fixedPayments, card] }).amount).toBe(
      rupees(20_500),
    );
  });
  it('D: can be negative', () => {
    const result = safeToSpend({
      takeHome: rupees(40_000),
      fixedPayments: [{ amount: rupees(35_000) }],
      plannedSavings: rupees(5_000),
      expenses: [rupees(2_300)],
    });
    expect(result.amount).toBe(rupees(-2_300));
  });
  it('never adds money back when more was logged than the card bill', () => {
    const card = { amount: rupees(1_000), alreadyLogged: rupees(4_000) };
    expect(safeToSpend({ ...caseA, fixedPayments: [...caseA.fixedPayments, card] }).amount).toBe(
      rupees(23_500),
    );
  });
});

describe('salary cycle', () => {
  it('E: uses the last day of a short month', () => {
    expect(cycleFor('2027-02-10', 31)).toEqual({ start: '2027-01-31', end: '2027-02-27' });
    expect(cycleFor('2027-02-28', 31)).toEqual({ start: '2027-02-28', end: '2027-03-30' });
  });
  it('crosses a year end', () => {
    expect(cycleFor('2027-01-03', 5)).toEqual({ start: '2026-12-05', end: '2027-01-04' });
  });
  it('finds none or two due dates near month ends', () => {
    expect(dueDatesIn({ start: '2027-01-31', end: '2027-02-27' }, 30)).toEqual([]);
    expect(dueDatesIn({ start: '2027-02-28', end: '2027-03-30' }, 30)).toEqual([
      '2027-02-28',
      '2027-03-30',
    ]);
  });
});

describe('money text', () => {
  it('uses Indian grouping', () => {
    expect(formatPaise(rupees(125_000))).toBe('₹1,25,000');
    expect(formatPaise(rupees(-2_300))).toBe('−₹2,300');
    expect(formatPaise(9_950)).toBe('₹99.50');
  });
  it('reads typed amounts and rejects anything else', () => {
    expect(parseRupees('₹1,250')).toBe(125_000);
    expect(parseRupees('99.5')).toBe(9_950);
    for (const bad of ['', '0', '-5', 'abc', '1.234']) expect(parseRupees(bad)).toBeNull();
  });
});

describe('dates', () => {
  it('takes today from India, not from UTC', () => {
    expect(todayInIndia(new Date('2026-12-24T18:29:00Z'))).toBe('2026-12-24');
    expect(todayInIndia(new Date('2026-12-24T18:30:00Z'))).toBe('2026-12-25');
  });
  it('does calendar arithmetic', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-25', '2027-01-01')).toBe(7);
    expect(dateInMonth(2028, 2, 31)).toBe('2028-02-29');
  });
  it('starts weeks on Monday', () => {
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21');
    expect(startOfWeek('2026-12-21')).toBe('2026-12-21');
  });
  it('writes friendly dates and times', () => {
    expect(relativeDate('2026-12-26', '2026-12-25')).toBe('Tomorrow');
    expect(formatTime(0)).toBe('12 am');
    expect(formatTime(13 * 60 + 5)).toBe('1:05 pm');
  });
});

describe('streak', () => {
  const today = '2026-12-25'; // Friday
  it('is not broken by rest days or an unfinished today', () => {
    expect(streak(new Set(['2026-12-24', '2026-12-22']), [3], today)).toBe(2);
  });
  it('stops at a missed day', () => {
    expect(streak(new Set(['2026-12-25', '2026-12-24', '2026-12-22']), [], today)).toBe(2);
  });
  it('ends when nothing was ever done', () => {
    expect(streak(new Set(), [0], today)).toBe(0);
  });
});
