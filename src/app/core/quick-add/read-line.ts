import { IsoDate } from '../dates/dates';
import { guessBillKind, guessCategory } from '../money/kinds';
import { findAmount } from './amount';
import { Draft, DraftKind } from './draft';
import { capital, cut, tidy } from './text';
import { findDate, findTime } from './when';

export interface Reading {
  draft: Draft;
  /** Why this was left as a plain task, or null when the line was clear. */
  doubt: string | null;
}

const DEFAULT_EVENT_MINUTES = 60;

const SPENT = /\b(?:i\s+)?(?:have\s+)?(?:spent|paid|bought)\b/i;
/** "Got paid" is income and "not paid" has not happened. */
const NOT_SPENT =
  /\b(?:get|gets|got|getting|be|been|is|was|are|were|not|never)\s+(?:\w+\s+)?paid\b/i;
const STILL_TO_DO = /^(?:pay|buy|book|send|transfer|order|recharge|collect|get|return|ask|call)\b/i;

const MONTHLY =
  /(?:\bof\s+)?\b(?:every|each|per)\s+month\b|\bmonthly\b|\/\s*month\b|\bevery\s+(?=(?:the\s+)?\d{1,2}(?:st|nd|rd|th)\b)/i;
const REPEATS =
  /\b(?:every|each)\s+(?:other\s+|alternate\s+|\d+\s+)?(?:days?|weeks?|months?|quarter|years?|morning|evening|night|weekdays?|weekend|sun|mon|tue|wed|thu|fri|sat)|\beveryday\b/i;
const DUE_DAY =
  /(?:\b(?:on|by|due)\s+)?(?:\bthe\s+)?\b(\d{1,2})(?:st|nd|rd|th)\b|\b(?:on|by|due)\s+(?:the\s+)?(\d{1,2})\b(?![\d,.]|\s*(?:k|rs|rupees|lakh)\b)|(?:\b(?:on|by)\s+)?(?:\bthe\s+)?\blast day\b/i;
const HAS_LIMITS = /\b(?:from|starting|until|till|except)\b/i;

/** Bullets, tick boxes and numbers that people put in front of list items. */
const LIST_MARK = /^\s*(?:(?:[-*•–]|\d{1,2}[.)])\s+)?(?:\[[ x]?\]\s*)?/i;

/**
 * Turns one line into a task, event, expense or monthly bill, using rules only.
 * When the line is not clear it stays a plain task with its full text, so nothing is lost.
 * `as` is the person's own choice of kind, which always wins.
 */
export function readLine(line: string, today: IsoDate, as?: DraftKind): Reading {
  const text = line.replace(LIST_MARK, '').replace(/\s+/g, ' ').trim();
  if (as === 'expense') return readExpense(text, today, as);
  if (as === 'bill') return readBill(text, today, as);
  if (as) return readPlan(text, today, as);

  if (SPENT.test(text) && !NOT_SPENT.test(text)) {
    const found = findAmount(findDate(text, today, 'back').rest);
    if (found.amount !== null || found.several) return readExpense(text, today);
  } else if (MONTHLY.test(text)) {
    const { amount, several } = findAmount(
      findDate(cut(text, spansOf(text, [MONTHLY, DUE_DAY])), today, 'forward').rest,
    );
    if (amount !== null || several) return readBill(text, today);
  }
  return readPlan(text, today);
}

/** Every field filled with the best guess, so switching kind starts from something useful. */
function guesses(text: string, today: IsoDate): Draft {
  return {
    kind: 'task',
    title: capital(text),
    date: today,
    start: null,
    minutes: DEFAULT_EVENT_MINUTES,
    amount: null,
    category: guessCategory(text),
    billKind: guessBillKind(text),
    dueDay: null,
    alreadyLogged: 0,
  };
}

/** Keeps the understood draft, or falls back to a plain task when there is a doubt. */
function settle(text: string, draft: Draft, doubt: string | null, as?: DraftKind): Reading {
  const title = capital(draft.title || text);
  if (as || !doubt) return { draft: { ...draft, title }, doubt: null };
  return { draft: { ...draft, kind: 'task', title: capital(text) }, doubt };
}

function readPlan(text: string, today: IsoDate, as?: 'task' | 'event'): Reading {
  const when = findDate(text, today, 'forward');
  const time = findTime(when.rest);
  const { amount, marked } = findAmount(time.rest);
  const base = guesses(text, today);
  const isEvent = as ? as === 'event' : time.start !== null;

  let doubt = when.doubt ?? time.doubt;
  if (REPEATS.test(text)) {
    doubt = 'Only monthly payments can repeat for now, so this is saved once.';
  } else if (/\b(?:spent|bought)\b/i.test(text) && amount === null) {
    doubt ??= 'If this is an expense, choose Expense and enter the amount.';
  } else if (
    amount !== null &&
    time.start === null &&
    !STILL_TO_DO.test(text) &&
    (marked || base.category !== 'Other' || base.billKind !== 'Bill')
  ) {
    doubt ??= 'There is an amount here. If it is not a task, choose Expense or Bill.';
  }
  if (!(isEvent ? time.rest : when.rest)) doubt ??= 'There is no name here, only a day or time.';

  return settle(
    text,
    {
      ...base,
      kind: isEvent ? 'event' : 'task',
      title: isEvent ? time.rest : when.rest,
      date: when.date ?? today,
      start: time.start,
      minutes: time.minutes ?? DEFAULT_EVENT_MINUTES,
      amount,
    },
    doubt,
    as,
  );
}

function readExpense(text: string, today: IsoDate, as?: 'expense'): Reading {
  const when = findDate(text, today, 'back');
  const found = findAmount(when.rest);
  const base = guesses(text, today);
  const note = tidy(cut(when.rest, found.spans).replace(SPENT, ' ')).replace(
    /^(?:on|for|at|in|to)\s+/i,
    '',
  );

  let doubt = when.doubt;
  if (found.several) doubt = 'There is more than one amount here. Choose Expense and enter one.';
  else if (when.date && when.date > today) doubt ??= 'This day is still to come. Check the day.';
  else if (base.billKind !== 'Bill')
    doubt =
      'If this bill is already in Money, tick it as paid there. Adding it here would count it twice.';

  return settle(
    text,
    {
      ...base,
      kind: 'expense',
      title: note || 'Expense',
      date: when.date && when.date <= today ? when.date : today,
      amount: found.amount,
    },
    doubt,
    as,
  );
}

function readBill(text: string, today: IsoDate, as?: 'bill'): Reading {
  const withoutMonthly = cut(text, spansOf(text, [MONTHLY]));
  const day = DUE_DAY.exec(withoutMonthly);
  const dueDay = day ? Number(day[1] ?? day[2] ?? 31) : null;
  const rest = cut(withoutMonthly, spansOf(withoutMonthly, [DUE_DAY]));
  const found = findAmount(rest);
  const base = guesses(text, today);

  let doubt: string | null = null;
  if (found.several) doubt = 'There is more than one amount here. Choose Bill and enter one.';
  else if (HAS_LIMITS.test(text)) doubt = 'Start and end dates for bills are not supported yet.';
  else if (dueDay === null)
    doubt = 'If this is a monthly bill, choose Bill and enter the day it is due.';
  else if (dueDay < 1 || dueDay > 31)
    doubt = 'That due day does not exist. Choose Bill to correct it.';

  return settle(
    text,
    {
      ...base,
      kind: 'bill',
      title: cut(rest, found.spans).replace(/^pay\s+/i, '') || base.billKind,
      amount: found.amount,
      dueDay,
    },
    doubt,
    as,
  );
}

function spansOf(text: string, patterns: readonly RegExp[]) {
  let left = text;
  return patterns.flatMap((pattern) => {
    const match = pattern.exec(left);
    if (!match) return [];
    const { index } = match;
    const { length } = match[0];
    left = left.slice(0, index) + '\0'.repeat(length) + left.slice(index + length);
    return [{ index, length }];
  });
}
