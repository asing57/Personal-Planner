import { addDays, dateInMonth, IsoDate } from '../dates/dates';

export interface Cycle {
  /** Payday. */
  start: IsoDate;
  /** The day before the next payday. */
  end: IsoDate;
}

/** The payday-to-payday cycle that contains `date`. */
export function cycleFor(date: IsoDate, salaryDay: number): Cycle {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const paydayThisMonth = dateInMonth(year, month, salaryDay);
  const offset = date >= paydayThisMonth ? 0 : -1;
  return {
    start: dateInMonth(year, month + offset, salaryDay),
    end: addDays(dateInMonth(year, month + offset + 1, salaryDay), -1),
  };
}

export const isInCycle = (date: IsoDate, cycle: Cycle): boolean =>
  date >= cycle.start && date <= cycle.end;

/** Every date in the cycle on which a monthly payment falls due. Can be none, or two, near month ends. */
export function dueDatesIn(cycle: Cycle, dueDay: number): IsoDate[] {
  const year = Number(cycle.start.slice(0, 4));
  const month = Number(cycle.start.slice(5, 7));
  return [0, 1]
    .map((offset) => dateInMonth(year, month + offset, dueDay))
    .filter((d) => isInCycle(d, cycle));
}

/** The first time a monthly payment falls due, today included. */
export function nextDue(dueDay: number, today: IsoDate): IsoDate {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const thisMonth = dateInMonth(year, month, dueDay);
  return thisMonth >= today ? thisMonth : dateInMonth(year, month + 1, dueDay);
}
