import { addDays, dateInMonth, daysBetween, IsoDate } from '../dates/dates';

/** The next birthday on or after today. A 29 February birthday uses the 28th in short years. */
export function nextBirthday(monthDay: string, today: IsoDate): IsoDate {
  const [month, day] = monthDay.split('-').map(Number);
  const year = Number(today.slice(0, 4));
  const thisYear = dateInMonth(year, month, day);
  return thisYear >= today ? thisYear : dateInMonth(year + 1, month, day);
}

/** When something that repeats every few days is due again. Never done means today. */
export function dueAgain(last: IsoDate | null, every: number, today: IsoDate): IsoDate {
  return last ? addDays(last, every) : today;
}

/** "Every day", "Every week", "Every 3 days". */
export function everyText(days: number): string {
  const named: Record<number, string> = {
    1: 'Every day',
    7: 'Every week',
    14: 'Every 2 weeks',
    30: 'Every month',
    90: 'Every 3 months',
  };
  return named[days] ?? `Every ${days} days`;
}

/** "3 days ago", "Yesterday", "2 weeks ago". */
export function agoText(date: IsoDate, today: IsoDate): string {
  const days = daysBetween(date, today);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

/** "In 3 days", "Tomorrow", "2 days late". */
export function dueText(date: IsoDate, today: IsoDate): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return '1 day late';
  if (days < 0) return `${-days} days late`;
  return days < 60 ? `In ${days} days` : `In ${Math.round(days / 30)} months`;
}

/** Minutes as "7 h 30 min". */
export function hoursText(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return [hours && `${hours} h`, (rest || !hours) && `${rest} min`].filter(Boolean).join(' ');
}
