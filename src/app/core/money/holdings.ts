import { addDays, daysBetween, IsoDate } from '../dates/dates';
import { Paise } from './money';

export const HOLDING_TYPES = [
  'Fixed deposit',
  'Mutual fund',
  'Stocks',
  'ETF',
  'Bonds',
  'Gold',
  'PPF',
  'EPF',
  'NPS',
  'Property',
  'Cash',
  'Other',
] as const;
export type HoldingType = (typeof HOLDING_TYPES)[number];
export type BucketNumber = 1 | 2 | 3 | 4;

/** Something a person owns. They type every value themselves. */
export interface Holding {
  id: string;
  name: string;
  type: HoldingType;
  /** The bank, fund house or broker, or empty. */
  provider: string;
  /** At most the last four digits of the folio or account, or empty. */
  ending: string;
  value: Paise;
  /** What was paid for it. Null when it is not known. */
  invested: Paise | null;
  /** Interest in percent a year. */
  rate: number | null;
  start: IsoDate | null;
  matures: IsoDate | null;
  units: number | null;
  /** Rupees for one unit, with up to four decimals like a fund's NAV. */
  price: number | null;
  notes: string;
  /** What it is meant for: one goal, or one of the four buckets, never both. */
  goalId: string | null;
  bucket: BucketNumber | null;
  /** Sold or finished. Kept, but not counted. */
  closed: boolean;
  /** The day the value was last checked. */
  asOf: IsoDate;
}

export const MOVE_KINDS = ['Put in', 'Took out', 'Income', 'Fee'] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];

/** Money that went into a holding or came out of it. */
export interface Move {
  id: string;
  holdingId: string;
  kind: MoveKind;
  amount: Paise;
  date: IsoDate;
}

/** Which extra questions make sense for a type. */
export const hasRate = (type: HoldingType): boolean =>
  ['Fixed deposit', 'Bonds', 'PPF', 'EPF'].includes(type);
export const hasMaturity = (type: HoldingType): boolean =>
  ['Fixed deposit', 'Bonds', 'PPF', 'NPS'].includes(type);
export const hasUnits = (type: HoldingType): boolean =>
  ['Mutual fund', 'Stocks', 'ETF', 'Gold'].includes(type);

const sum = (amounts: readonly Paise[]): Paise => amounts.reduce((a, b) => a + b, 0);
export const valueOf = (holdings: readonly Holding[]): Paise =>
  sum(holdings.map(({ value }) => value));

export interface Totals {
  value: Paise;
  /** Gain or loss, only for holdings whose cost is known. Null when none is. */
  gain: Paise | null;
  /** Percent of what was put in. */
  percent: number | null;
  /** How many have no cost, and are left out of the gain. */
  unknown: number;
}

/** Counts what is given. A missing cost is never guessed. */
export function totalsOf(holdings: readonly Holding[]): Totals {
  const known = holdings.filter(({ invested }) => invested !== null);
  const invested = sum(known.map((item) => item.invested!));
  const gain = known.length ? valueOf(known) - invested : null;
  return {
    value: valueOf(holdings),
    gain,
    percent: gain !== null && invested > 0 ? (gain / invested) * 100 : null,
    unknown: holdings.length - known.length,
  };
}

export interface TypeGroup {
  type: HoldingType;
  value: Paise;
  /** Part of everything, 0 to 100. */
  share: number;
  holdings: Holding[];
}

/** Split by type, the largest first. */
export function byType(holdings: readonly Holding[]): TypeGroup[] {
  const all = valueOf(holdings);
  return HOLDING_TYPES.map((type) => {
    const own = holdings.filter((item) => item.type === type).sort((a, b) => b.value - a.value);
    const value = valueOf(own);
    return { type, value, share: all ? (value / all) * 100 : 0, holdings: own };
  })
    .filter((group) => group.holdings.length)
    .sort((a, b) => b.value - a.value);
}

/** Maturing within some days, or matured already and still open. The earliest first. */
export function maturing(
  holdings: readonly Holding[],
  today: IsoDate,
  days: number,
): (Holding & { matures: IsoDate })[] {
  const last = addDays(today, days);
  return holdings
    .filter((item): item is Holding & { matures: IsoDate } =>
      Boolean(!item.closed && item.matures && item.matures <= last),
    )
    .sort((a, b) => a.matures.localeCompare(b.matures));
}

/** Values older than this are worth checking again. */
export const STALE_DAYS = 90;
export const isStale = (holding: Holding, today: IsoDate): boolean =>
  daysBetween(holding.asOf, today) > STALE_DAYS;

/** The largest amount the database keeps, in paise. */
export const MOST = 10_000_000_000_000;

/** What a move does to the value of its holding. Income is paid out, so it changes nothing. */
export function afterMove(value: Paise, kind: MoveKind, amount: Paise): Paise {
  if (kind === 'Put in') return Math.min(value + amount, MOST);
  if (kind === 'Income') return value;
  return Math.max(0, value - amount);
}

/**
 * The yearly return that explains all dated payments and today's value, in percent. This is XIRR.
 * Null when there is no single answer: too little history, or money going in and out in turns.
 */
export function yearlyReturn(
  moves: readonly Pick<Move, 'kind' | 'amount' | 'date'>[],
  value: Paise,
  today: IsoDate,
): number | null {
  // A fee is taken from the holding, so it already shows in a lower value.
  const flows = moves
    .filter(({ kind }) => kind !== 'Fee')
    .map(({ kind, amount, date }) => ({ date, amount: kind === 'Put in' ? -amount : amount }));
  if (!flows.length || flows.some(({ date }) => date > today)) return null;
  const first = flows.reduce((min, { date }) => (date < min ? date : min), today);
  if (first === today) return null;
  const byDay = new Map<number, number>();
  for (const { date, amount } of [...flows, { date: today, amount: value }]) {
    const day = daysBetween(first, date);
    byDay.set(day, (byDay.get(day) ?? 0) + amount);
  }
  const list = [...byDay].sort(([a], [b]) => a - b).filter(([, amount]) => amount !== 0);
  const turns = list.filter(([, a], i) => i > 0 && Math.sign(a) !== Math.sign(list[i - 1][1]));
  if (turns.length !== 1 || list[0][1] > 0) return null;
  const worth = (rate: number) =>
    list.reduce((total, [day, amount]) => total + amount / (1 + rate) ** (day / 365), 0);
  let [low, high] = [-0.9999, 10];
  while (worth(low) * worth(high) > 0 && high < 1e6) high *= 10;
  if (worth(low) * worth(high) > 0) return null;
  for (let i = 0; i < 160; i++) {
    const middle = (low + high) / 2;
    if (worth(low) * worth(middle) <= 0) high = middle;
    else low = middle;
  }
  return ((low + high) / 2) * 100;
}
