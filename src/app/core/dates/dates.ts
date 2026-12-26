/** Calendar date as YYYY-MM-DD. Never a timestamp, so time zones cannot shift it. */
export type IsoDate = string;

const DAY_MS = 86_400_000;

const toUtc = (date: IsoDate): Date => new Date(`${date}T00:00:00Z`);
const fromUtc = (date: Date): IsoDate => date.toISOString().slice(0, 10);

/** The calendar date in India at the given moment. */
export function todayInIndia(now: Date): IsoDate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromUtc(new Date(toUtc(date).getTime() + days * DAY_MS));
}

/** Whole days from one date to another. Negative when `to` is earlier. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS);
}

/** 0 = Sunday ... 6 = Saturday. */
export function weekday(date: IsoDate): number {
  return toUtc(date).getUTCDay();
}

/** Weeks run Monday to Sunday, so the Sunday review closes the week. */
export function startOfWeek(date: IsoDate): IsoDate {
  return addDays(date, -((weekday(date) + 6) % 7));
}

/** A day of the month, moved to the last day when the month is too short. Month is 1-12, and may overflow. */
export function dateInMonth(year: number, month: number, day: number): IsoDate {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return fromUtc(new Date(Date.UTC(year, month - 1, Math.min(day, lastDay))));
}

export type DateStyle = 'short' | 'weekday' | 'long' | 'dayName';

const FORMATS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  short: { day: 'numeric', month: 'short' },
  weekday: { weekday: 'short', day: 'numeric', month: 'short' },
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  dayName: { weekday: 'long' },
};

export function formatDate(date: IsoDate, style: DateStyle = 'short'): string {
  return new Intl.DateTimeFormat('en-IN', { ...FORMATS[style], timeZone: 'UTC' }).format(
    toUtc(date),
  );
}

/** "Today", "Tomorrow", "Yesterday" or a short date. */
export function relativeDate(date: IsoDate, today: IsoDate): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  return formatDate(date, 'weekday');
}

/** Minutes after midnight shown as "4 pm" or "7:30 am". */
export function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  const suffix = hour < 12 ? 'am' : 'pm';
  const shown = hour % 12 || 12;
  return minute ? `${shown}:${String(minute).padStart(2, '0')} ${suffix}` : `${shown} ${suffix}`;
}

/** Minutes after midnight in India at the given moment. */
export function minuteInIndia(now: Date): number {
  const [hour, minute] = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(now)
    .split(':');
  return Number(hour) * 60 + Number(minute);
}
