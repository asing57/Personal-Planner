import { Paise } from './money';

export interface GrowthInput {
  /** Already there at the start. */
  start: Paise;
  /** Added at the end of each month. */
  monthly: Paise;
  /** Percent a year. An assumption, not a promise. */
  rate: number;
  years: number;
  inflation: number;
}
export interface GrowthYear {
  year: number;
  invested: Paise;
  value: Paise;
  /** The value in today's money. */
  today: Paise;
}

/** The monthly rate that gives this yearly rate after twelve months. */
export const monthlyRate = (yearly: number): number => (1 + yearly / 100) ** (1 / 12) - 1;

/** What a monthly amount and a starting amount could become, year by year. */
export function grow({ start, monthly, rate, years, inflation }: GrowthInput): GrowthYear[] {
  const each = monthlyRate(rate);
  let value = start;
  return Array.from({ length: years + 1 }, (_, year) => {
    if (year) for (let month = 0; month < 12; month++) value = value * (1 + each) + monthly;
    return {
      year,
      invested: start + monthly * 12 * year,
      value: Math.round(value),
      today: Math.round(value / (1 + inflation / 100) ** year),
    };
  });
}
