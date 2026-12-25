import { Paise, rupees } from '../money/money';
import { Span } from './text';

export interface AmountFound {
  amount: Paise | null;
  /** Written with ₹, Rs or rupees. */
  marked: boolean;
  /** More than one number could be the amount. */
  several: boolean;
  spans: Span[];
}

const NUMBER =
  /(₹|\brs\.?|\binr\b)?\s*(\d[\d,]*(?:\.\d{1,2})?)(?:\s*(k|lakhs?|lacs?|crores?|cr)(?![a-z]))?(\s*(?:\/-|rs\b\.?|rupees?\b|inr\b))?/gi;
/** What follows a number that is a quantity, a time or part of a longer code, not money. */
const NOT_MONEY =
  /^(?:[\w:%/]|\.\d|\s*(?:g|gms?|grams?|kgs?|ml|l|ltr|lit(?:re|er)s?|kms?|pcs?|pieces?|pages?|mins?|minutes?|h|hrs?|hours?|days?|weeks?|months?|years?|people|steps|gb|x|%|am|pm)\b)/i;
const GROUPED = /^\d+$|^\d{1,3}(?:,\d{2,3})*,\d{3}$/;
/** Unmarked numbers this small are probably a count, as in "2 coffees". */
const SMALL_COUNT = rupees(20);
const LARGEST = rupees(999_999_999);

const times = (unit = ''): number =>
  /^k/i.test(unit) ? 1_000 : /^l/i.test(unit) ? 100_000 : /^c/i.test(unit) ? 10_000_000 : 1;

export function findAmount(text: string): AmountFound {
  const found = [...text.matchAll(NUMBER)].flatMap((match) => {
    const [whole, before, digits, unit, after] = match;
    const number = digits.replace(/,$/, '');
    const start = match.index + whole.length - whole.trimStart().length;
    const end = match.index + whole.length;
    if (!GROUPED.test(number.split('.')[0])) return [];
    if (!before && /[\w.,:/\-−]$/.test(text.slice(0, start))) return [];
    if (NOT_MONEY.test(text.slice(end))) return [];
    const amount = rupees(Number(number.replace(/,/g, '')) * times(unit));
    if (amount <= 0 || amount > LARGEST) return [];
    // "Lunch for 450" should leave "Lunch", not "Lunch for".
    const lead = /\b(?:for|of|worth)\s+$/i.exec(text.slice(0, start));
    const index = lead && !text.slice(end).trim() ? lead.index : start;
    return [{ amount, marked: !!(before || after), index, length: end - index }];
  });

  const marked = found.filter((item) => item.marked);
  const large = found.filter((item) => item.amount > SMALL_COUNT);
  const likely = marked.length ? marked : large.length ? large : found;
  const only = likely.length === 1 ? likely[0] : null;
  return {
    amount: only?.amount ?? null,
    marked: marked.length > 0,
    several: likely.length > 1,
    spans: only ? [only] : [],
  };
}
