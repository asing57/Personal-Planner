import { addDays, IsoDate, weekday } from '../dates/dates';

/**
 * Days done in a row. Rest days are skipped, so they never break a streak.
 * Today counts when done, but an unfinished today does not break anything yet.
 */
export function streak(
  doneDates: ReadonlySet<IsoDate>,
  restDays: readonly number[],
  today: IsoDate,
): number {
  if (restDays.length >= 7) return 0;
  let count = 0;
  let day = today;
  if (!doneDates.has(day)) day = addDays(day, -1);
  for (;;) {
    if (doneDates.has(day)) count++;
    else if (!restDays.includes(weekday(day))) return count;
    day = addDays(day, -1);
  }
}
