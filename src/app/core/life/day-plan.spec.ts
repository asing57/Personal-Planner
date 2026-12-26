import { describe, expect, it } from 'vitest';
import { formatTime } from '../dates/dates';
import {
  dayInOrder, DayPlan, dayProblem, isNextDay, isOver, lastCoffee, mealTimes, newDay, readTime,
  sinceWaking, SLOTS, writeTime,
} from './day-plan'; // prettier-ignore

const at = (text: string) => readTime(text)!;
const day = (wake: string, sleep: string, more: Partial<DayPlan> = {}): DayPlan => ({
  ...newDay(),
  wake: at(wake),
  sleep: at(sleep),
  ...more,
});
const times = (plan: DayPlan) => SLOTS.map((slot) => formatTime(mealTimes(plan)[slot]));

describe('meal times that fit a day', () => {
  it('an ordinary day', () => {
    expect(times(day('07:00', '23:00'))).toEqual(['8 am', '1 pm', '4:30 pm', '8 pm']);
  });
  it('a night shift counts forward from waking, over midnight', () => {
    const night = day('16:00', '08:00', { workStart: at('21:00'), workEnd: at('06:00') });
    expect(times(night)).toEqual(['5 pm', '10 pm', '1:30 am', '5 am']);
    expect(isNextDay(night, mealTimes(night).Dinner)).toBe(true);
    expect(dayProblem(night)).toBe('');
  });
  it('sleeping after midnight', () => {
    expect(times(day('08:30', '00:30'))).toEqual(['9:30 am', '2:30 pm', '6 pm', '9:30 pm']);
  });
  it('breakfast comes before an early start at work', () => {
    const plan = day('06:00', '22:00', { workStart: at('07:00'), workEnd: at('15:00') });
    expect(times(plan)[0]).toBe('6:30 am');
  });
  it('a meal moves out of the way of a workout', () => {
    expect(times(day('06:00', '22:30', { workout: at('07:00') }))[0]).toBe('8 am');
    expect(times(day('07:00', '23:00', { workout: at('17:00') }))[2]).toBe('6 pm');
  });
  it('stays in order and inside the day, whatever the hours', () => {
    for (let awake = 480; awake <= 1320; awake += 45)
      for (let workout = -1; workout <= awake; workout += 60) {
        const plan = day('07:00', '23:00', {
          sleep: (420 + awake) % 1440,
          workout: workout < 0 ? null : (420 + workout) % 1440,
        });
        const since = SLOTS.map((slot) => sinceWaking(plan, mealTimes(plan)[slot]));
        expect(since).toEqual([...since].sort((a, b) => a - b));
        expect(new Set(since).size).toBe(4);
        expect(since[3]).toBeLessThan(awake);
      }
  });
  it('a time the person chose stays', () => {
    const plan = day('07:00', '23:00');
    plan.meals = { ...plan.meals, Lunch: at('12:10') };
    expect(times(plan)).toEqual(['8 am', '12:10 pm', '4:30 pm', '8 pm']);
  });
});

it('the last tea or coffee is so many hours before sleep', () => {
  expect(lastCoffee(day('07:00', '23:00'))).toBeNull();
  expect(formatTime(lastCoffee(day('07:00', '23:00', { cutOff: 8 }))!)).toBe('3 pm');
  expect(formatTime(lastCoffee(day('08:00', '01:00', { cutOff: 6 }))!)).toBe('7 pm');
});

it('lists the day from waking to sleep', () => {
  const plan = day('07:00', '23:00', { workStart: 570, workEnd: 1110, workout: 1140, cutOff: 8 });
  expect(dayInOrder(plan).map(({ name }) => name)).toEqual([
    'Wake up', 'Breakfast', 'Work starts', 'Lunch', 'Last tea or coffee', 'Snack', 'Work ends',
    'Workout', 'Dinner', 'Sleep',
  ]); // prettier-ignore
});

it('says what must be corrected', () => {
  expect(dayProblem(day('07:00', '23:00'))).toBe('');
  expect(dayProblem(day('07:00', '07:00'))).toContain('8 to 22 hours');
  expect(dayProblem(day('07:00', '23:00', { workStart: 540 }))).toContain('leave both empty');
  expect(dayProblem(day('07:00', '23:00', { workout: 180 }))).toContain('workout');
  expect(dayProblem(day('07:00', '23:00', { cutOff: 16 }))).toContain('fewer hours');
  const plan = day('07:00', '23:00');
  plan.meals = { ...plan.meals, Dinner: 120 };
  expect(dayProblem(plan)).toContain('Dinner');
});

it('knows which meals of today are over', () => {
  const plan = day('07:00', '23:00');
  const over = (now: string) => SLOTS.filter((slot) => isOver(plan, slot, at(now)));
  expect(over('05:00')).toEqual([]);
  expect(over('14:00')).toEqual(['Breakfast', 'Lunch']);
  expect(over('23:30')).toHaveLength(4);
});

it('reads and writes the time boxes', () => {
  expect(readTime('')).toBeNull();
  expect(readTime('25:00')).toBeNull();
  expect(writeTime(at('00:05'))).toBe('00:05');
  expect(writeTime(null)).toBe('');
});
