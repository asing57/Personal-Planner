import { addDays, dateInMonth, IsoDate, startOfWeek, weekday } from '../dates/dates';
import { cut, Span } from './text';

export interface DateFound {
  date: IsoDate | null;
  /** The text without the date words. */
  rest: string;
  doubt: string | null;
}

export interface TimeFound {
  /** Minutes after midnight. With a doubt, this is only a likely guess. */
  start: number | null;
  minutes: number | null;
  rest: string;
  doubt: string | null;
}

const MONTH =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY =
  'sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?';
const YEAR = '20[2-9]\\d';
const ON = '(?:\\b(?:on|by|due|for)\\s+(?:the\\s+)?)?';
const END = "(?!['’\\w])";
const re = (source: string) => new RegExp(source, 'gi');

const monthNumber = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

function exactDate(year: number, month: number, day: number): IsoDate | null {
  if (month < 1 || month > 12 || day < 1) return null;
  const date = dateInMonth(year, month, day);
  return Number(date.slice(8)) === day ? date : null;
}

/**
 * Finds the day a line talks about. Plans look forward and spending looks back, so "Tue" is the
 * coming Tuesday for a plan and the latest Tuesday for an expense.
 */
export function findDate(text: string, today: IsoDate, looking: 'forward' | 'back'): DateFound {
  const forward = looking === 'forward';
  const step = forward ? 1 : -1;
  const suits = (date: IsoDate) => (forward ? date >= today : date <= today);
  const thisYear = Number(today.slice(0, 4));
  const thisMonth = Number(today.slice(5, 7));

  /** Without a year, takes the nearest one in the right direction. */
  const dayMonth = (day: number, month: number, year?: string): IsoDate | null => {
    if (year) return exactDate(Number(year.length === 2 ? `20${year}` : year), month, day);
    for (let i = 0; i <= 4; i++) {
      const date = exactDate(thisYear + i * step, month, day);
      if (date && suits(date)) return date;
    }
    return null;
  };
  const dayOnly = (day: number): IsoDate | null => {
    for (let i = 0; i <= 2; i++) {
      // exactDate needs a real month, so count months from year 0.
      const months = thisYear * 12 + thisMonth - 1 + i * step;
      const date = exactDate(Math.floor(months / 12), (months % 12) + 1, day);
      if (date && suits(date)) return date;
    }
    return null;
  };
  const dayName = (name: string, which?: string): IsoDate => {
    const target = DAYS.indexOf(name.slice(0, 3).toLowerCase());
    const ahead = (target - weekday(today) + 7) % 7;
    if (which === 'next') return addDays(startOfWeek(today), 7 + ((target + 6) % 7));
    if (which === 'last') return addDays(today, -((7 - ahead) % 7 || 7));
    if (!forward) return addDays(today, -((7 - ahead) % 7));
    return addDays(today, which ? ahead : ahead || 7);
  };

  /** Returns a date, null for an impossible date, or undefined when the words mean something else. */
  type Reader = (match: RegExpMatchArray, after: string) => IsoDate | null | undefined;
  const named: [RegExp, Reader][] = [
    [re(`${ON}\\bday after tomorrow${END}`), () => addDays(today, 2)],
    [re(`\\bday before yesterday${END}`), () => addDays(today, -2)],
    [re(`${ON}\\b(?:tomorrow|tomorow|tmrw|tmr)${END}`), () => addDays(today, 1)],
    [re(`\\byesterday${END}`), () => addDays(today, -1)],
    [re(`${ON}\\b(?:today|tonight)${END}`), () => today],
    [
      re(`\\bin\\s+(\\d{1,2}|a|one)\\s+(day|week)s?${END}`),
      ([, count, unit]) => addDays(today, (Number(count) || 1) * (unit[0] === 'd' ? 1 : 7)),
    ],
    [
      re(`\\b(\\d{1,2}|a|one)\\s+(day|week)s?\\s+ago${END}`),
      ([, count, unit]) => addDays(today, -(Number(count) || 1) * (unit[0] === 'd' ? 1 : 7)),
    ],
    [re(`${ON}\\bnext week${END}`), () => (forward ? addDays(startOfWeek(today), 7) : undefined)],
    [
      re(`${ON}\\b(${YEAR})-(\\d{2})-(\\d{2})\\b`),
      ([, y, m, d]) => exactDate(Number(y), Number(m), Number(d)),
    ],
    [
      re(
        `${ON}\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of\\s+|[\\s-]*)(${MONTH})(?:,?[\\s-]+(${YEAR}))?${END}`,
      ),
      ([, d, m, y]) => dayMonth(Number(d), monthNumber(m), y),
    ],
    [
      re(
        `${ON}\\b(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(${YEAR}))?${END}(?!\\s*(?:[ap]\\.?m\\b|:\\d))`,
      ),
      ([, m, d, y]) => dayMonth(Number(d), monthNumber(m), y),
    ],
    [
      re(`${ON}\\b(\\d{1,2})([/-])(\\d{1,2})\\2(${YEAR}|\\d{2})\\b`),
      ([, d, , m, y]) => dayMonth(Number(d), Number(m), y),
    ],
    [
      re(`${ON}\\b(\\d{1,2})/(\\d{1,2})\\b(?!/)`),
      ([whole, d, m], after) => {
        if (/24\/7$/.test(whole) || /^\s*(?:kg|g|l|litres?|day|hour|cup|plate)\b/i.test(after))
          return undefined;
        return dayMonth(Number(d), Number(m)) ?? undefined;
      },
    ],
    [
      re(`(\\b(?:on|by|due)\\s+(?:the\\s+)?)?\\b(\\d{1,2})(?:st|nd|rd|th)${END}`),
      ([, prefix, d], after) => {
        const isDate = prefix
          ? !/^\s*(?:floor|round|page|class|standard|cross|main|street|block|phase)\b/i.test(after)
          : /^\s*(?:$|,|at\b|\d)/i.test(after);
        return isDate ? dayOnly(Number(d)) : undefined;
      },
    ],
  ];
  const weekdays: [RegExp, Reader] = [
    re(`(\\b(?:on|by|due|for)\\s+)?(?:\\b(this|coming|next|last)\\s+)?\\b(${DAY})${END}`),
    ([, prefix, which, name], after) => {
      // "Sun cream" and "sat down" are not days.
      const unclear = /^(?:sun|sat)$/i.test(name) && !prefix && !which;
      if (unclear && !/^\s*(?:$|[,.]|at\b|\d|morning|afternoon|evening|night)/i.test(after))
        return undefined;
      return dayName(name, which?.toLowerCase());
    },
  ];

  let left = text;
  let doubt: string | null = null;
  const spans: Span[] = [];
  const collect = ([pattern, read]: [RegExp, Reader]): IsoDate[] => {
    const dates: IsoDate[] = [];
    for (const match of [...left.matchAll(pattern)]) {
      const date = read(match, left.slice(match.index + match[0].length));
      if (date === undefined) continue;
      const before = left.slice(0, match.index);
      if (/\b(?:before|after|until|till|since|from|except)\s+(?:the\s+)?$/i.test(before)) {
        doubt ??= 'The day is written as a limit or a range. Check the day.';
      } else if (/\d(?:st|nd|rd|th)?\s*(?:-|–|to|and|or|&)\s*$/i.test(before)) {
        doubt ??= 'There is more than one day here. Choose the right one.';
      } else if (date === null) {
        doubt ??= 'That date does not exist. Check the day.';
      }
      if (date) dates.push(date);
      spans.push({ index: match.index, length: match[0].length });
      left = before + '\0'.repeat(match[0].length) + left.slice(match.index + match[0].length);
    }
    return dates;
  };

  const exact = named.flatMap(collect);
  // "Tue 5 Jan" is one day when 5 January is a Tuesday.
  const byName = collect(weekdays).filter(
    (date) => !exact.some((other) => weekday(other) === weekday(date)),
  );
  const dates = [...new Set([...exact, ...byName])];
  if (dates.length > 1) doubt ??= 'There is more than one day here. Choose the right one.';
  return { date: dates[0] ?? null, rest: cut(text, spans), doubt };
}

const CLOCK = '(\\d{1,2})(?:([:.])(\\d{2}))?\\s*(?:([ap])(?:\\.\\s?m\\b\\.?|\\s?m\\b))?';
const TIME_RANGE = new RegExp(
  `(?:\\b(?:from|at|between)\\s+)?\\b${CLOCK}\\s*(?:-|–|to|till|and)\\s*${CLOCK}`,
  'i',
);
const TIME_AMPM = new RegExp(
  '(?:\\b(?:at|by|from|around)\\s+|@\\s*)?\\b(\\d{1,2})(?:[:.]([0-5]\\d))?\\s*([ap])(?:\\.\\s?m\\b\\.?|\\s?m\\b)',
  'i',
);
const TIME_24 = /(?:\b(?:at|by|from|around)\s+|@\s*)?\b(\d{1,2}):([0-5]\d)\b/i;
const NOON = /(?:\b(?:at|by|around)\s+)?\bnoon\b/i;
const AT_HOUR = /(?:\b(?:at|around)\s+|@\s*)(\d{1,2})(?=\s*(?:$|,|with\b|for\b|in\b))/i;
const DURATION =
  /(?:\bfor\s+)?(?:\b(\d{1,2}(?:\.\d+)?)\s*(?:hours?|hrs?|h)(?![a-z])(?:\s*(?:and\s+)?(\d{1,2})\s*(?:minutes?|mins?|m)\b)?|\b(\d{1,3})\s*(?:minutes?|mins?)\b|\bhalf (?:an )?hour\b)|\bfor (?:an|one) hour\b/i;

const AM_OR_PM = 'Is that morning or evening? Check the time.';
const spanOf = (match: RegExpExecArray): Span => ({ index: match.index, length: match[0].length });
const with12 = (hour: number, minute: number, half: string): number | null =>
  hour < 1 || hour > 12 || minute > 59
    ? null
    : ((hour % 12) + (half.toLowerCase() === 'p' ? 12 : 0)) * 60 + minute;
/** 7 to 11 is more often morning; 12 to 6 is more often afternoon. */
const likely = (hour: number, minute = 0): number =>
  (hour >= 1 && hour <= 6 ? hour + 12 : hour) * 60 + minute;

export function findTime(text: string): TimeFound {
  const none = { start: null, minutes: null, rest: text, doubt: null };

  const range = readRange(text);
  if (range) {
    const rest = cut(text, [range.span]);
    return { ...range, rest, doubt: hasClock(rest) ? MANY_TIMES : range.doubt };
  }

  let match: RegExpExecArray | null;
  let start: number | null = null;
  let doubt: string | null = null;
  if ((match = TIME_AMPM.exec(text))) {
    start = with12(Number(match[1]), Number(match[2] ?? 0), match[3]);
  } else if ((match = TIME_24.exec(text))) {
    const hour = Number(match[1]);
    if (hour <= 23) {
      const unclear = hour >= 1 && hour <= 12 && !match[1].startsWith('0');
      start = unclear ? likely(hour, Number(match[2])) : hour * 60 + Number(match[2]);
      if (unclear) doubt = AM_OR_PM;
    }
  } else if ((match = NOON.exec(text))) {
    start = 720;
  } else if ((match = AT_HOUR.exec(text)) && Number(match[1]) >= 1 && Number(match[1]) <= 12) {
    start = likely(Number(match[1]));
    doubt = AM_OR_PM;
  }
  if (!match || start === null) return none;

  let rest = cut(text, [spanOf(match)]);
  if (hasClock(rest)) doubt = MANY_TIMES;
  let minutes: number | null = null;
  const lasts = DURATION.exec(rest);
  if (lasts) {
    const [whole, hours, extra, only] = lasts;
    minutes = only
      ? Number(only)
      : hours
        ? Math.round(Number(hours) * 60) + Number(extra ?? 0)
        : /half/i.test(whole)
          ? 30
          : 60;
    rest = cut(rest, [spanOf(lasts)]);
  }
  return { start, minutes, rest, doubt };
}

const MANY_TIMES = 'There is more than one time here. Check the time.';
const hasClock = (text: string): boolean =>
  TIME_AMPM.test(text) || TIME_24.test(text) || NOON.test(text);

/** "4-5pm", "11am to 1pm" or "16:00-17:30". */
function readRange(text: string) {
  const match = TIME_RANGE.exec(text);
  if (!match) return null;
  const [, h1, colon1, m1, half1, h2, colon2, m2, half2] = match;
  let start: number | null;
  let end: number | null;
  let doubt: string | null = null;
  if (half2) {
    end = with12(Number(h2), Number(m2 ?? 0), half2);
    start = with12(Number(h1), Number(m1 ?? 0), half1 ?? half2);
    // "11-1pm" starts in the morning.
    if (!half1 && start !== null && end !== null && start >= end)
      start = with12(Number(h1), Number(m1 ?? 0), 'a');
  } else if (!half1 && colon1 === ':' && colon2 === ':') {
    start = Number(h1) * 60 + Number(m1);
    end = Number(h2) * 60 + Number(m2);
    if (Number(h1) > 23 || Number(h2) > 23) return null;
    if (start < 780 && end < 780 && !h1.startsWith('0')) doubt = AM_OR_PM;
  } else return null;
  if (start === null || end === null) return null;
  const minutes = end > start ? end - start : end + 1440 - start;
  return { start, minutes, doubt, span: spanOf(match) };
}
