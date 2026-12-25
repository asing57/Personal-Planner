import { agoText, dueAgain, dueText, everyText, hoursText, nextBirthday } from './dates';
import { habitLook } from './habit-look';

const TODAY = '2026-12-25';

describe('dates of daily life', () => {
  it('finds the next birthday, across a new year and on 29 February', () => {
    expect(nextBirthday('12-25', TODAY)).toBe(TODAY);
    expect(nextBirthday('12-24', TODAY)).toBe('2027-12-24');
    expect(nextBirthday('01-03', TODAY)).toBe('2027-01-03');
    expect(nextBirthday('02-29', TODAY)).toBe('2027-02-28');
    expect(nextBirthday('02-29', '2028-01-01')).toBe('2028-02-29');
  });
  it('repeats chores from the day they were last done', () => {
    expect(dueAgain('2026-12-20', 7, TODAY)).toBe('2026-12-27');
    expect(dueAgain(null, 7, TODAY)).toBe(TODAY);
  });
  it('says it in words', () => {
    expect(everyText(7)).toBe('Every week');
    expect(everyText(3)).toBe('Every 3 days');
    expect(agoText('2026-12-24', TODAY)).toBe('Yesterday');
    expect(agoText('2026-12-04', TODAY)).toBe('3 weeks ago');
    expect(dueText('2026-12-23', TODAY)).toBe('2 days late');
    expect(dueText('2026-12-26', TODAY)).toBe('Tomorrow');
    expect(hoursText(450)).toBe('7 h 30 min');
    expect(hoursText(480)).toBe('8 h');
    expect(hoursText(0)).toBe('0 min');
  });
});

describe('habit look', () => {
  it('guesses a picture from the name', () => {
    expect(habitLook('Drink water').icon).toBe('water');
    expect(habitLook('Walk after dinner').icon).toBe('walk');
    expect(habitLook('In bed by 11').icon).toBe('sleep');
  });
  it('gives unknown habits different colours', () => {
    expect(habitLook('Zzyzx', 0).hue).not.toBe(habitLook('Zzyzx', 1).hue);
  });
});
