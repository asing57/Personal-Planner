import { formatDate, formatTime, IsoDate, relativeDate } from '../dates/dates';
import { nextDue } from '../money/cycle';
import { BillKind, Category } from '../money/kinds';
import { formatPaise, Paise } from '../money/money';

export const DRAFT_KINDS = ['task', 'event', 'expense', 'bill'] as const;
export type DraftKind = (typeof DRAFT_KINDS)[number];

/**
 * What quick add understood, before it is saved. Every kind keeps every field, so correcting
 * the kind can reuse what was already read.
 */
export interface Draft {
  kind: DraftKind;
  title: string;
  /** Tasks, events and expenses. */
  date: IsoDate;
  /** Events: minutes after midnight, and how long it lasts. */
  start: number | null;
  minutes: number | null;
  /** Expenses and bills. */
  amount: Paise | null;
  category: Category;
  billKind: BillKind;
  /** Bills: day of the month, 1-31. */
  dueDay: number | null;
  /** Card bills: the part already logged in this app. Null when what was typed is not an amount. */
  alreadyLogged: Paise | null;
}

/** What stops this from being saved, in plain words, or null when it is ready. */
export function draftProblem(draft: Draft, today: IsoDate): string | null {
  if (!draft.title.trim()) return 'Write a few words so you can recognise it later.';
  if (draft.kind === 'expense' || draft.kind === 'bill') {
    if (draft.amount === null) return 'Enter an amount above zero, such as 450.';
  }
  if (draft.kind === 'bill') {
    const day = draft.dueDay;
    if (day === null || !Number.isInteger(day) || day < 1 || day > 31)
      return 'Enter the day of the month it is due, from 1 to 31.';
    return draft.billKind === 'Card bill' && draft.alreadyLogged === null
      ? 'Enter how much of the card bill you already logged, or leave it empty.'
      : null;
  }
  if (!/^20\d\d-\d\d-\d\d$/.test(draft.date)) return 'Choose a day.';
  if (draft.kind === 'expense' && draft.date > today)
    return 'An expense cannot be in the future. Choose today or an earlier day.';
  if (draft.kind === 'event') {
    if (draft.start === null) return 'Choose a start time.';
    if (!draft.minutes || !Number.isInteger(draft.minutes) || draft.minutes < 1)
      return 'Enter how many minutes it lasts.';
    if (draft.start + draft.minutes > 1440)
      return 'An event must end by midnight. Shorten it or start earlier.';
  }
  return null;
}

/** "Tomorrow" or "Tue, 29 Dec", with the year when it is not this year. */
function dayText(date: IsoDate, today: IsoDate): string {
  if (!date) return 'no day yet';
  const year = date.slice(0, 4);
  return relativeDate(date, today) + (year === today.slice(0, 4) ? '' : ` ${year}`);
}

function lengthText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [
    hours ? `${hours} ${hours === 1 ? 'hour' : 'hours'}` : '',
    rest ? `${rest} ${rest === 1 ? 'minute' : 'minutes'}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** The draft in one line, such as "Event, Tue, 29 Dec 2026, 4 pm, 1 hour". */
export function describeDraft(draft: Draft, today: IsoDate): string {
  const amount = draft.amount === null ? 'no amount yet' : formatPaise(draft.amount);
  switch (draft.kind) {
    case 'task':
      return `Task, ${dayText(draft.date, today)}`;
    case 'event':
      return [
        'Event',
        dayText(draft.date, today),
        draft.start === null ? 'no time yet' : formatTime(draft.start),
        ...(draft.minutes ? [lengthText(draft.minutes)] : []),
      ].join(', ');
    case 'expense':
      return `Expense, ${amount}, ${draft.category}, ${dayText(draft.date, today)}`;
    case 'bill': {
      const day = draft.dueDay;
      if (!day || day > 31) return `Monthly bill, ${amount}, no due day yet`;
      const first = nextDue(day, today);
      return `Monthly bill, ${amount}, first due ${formatDate(first)} ${first.slice(0, 4)}`;
    }
  }
}
