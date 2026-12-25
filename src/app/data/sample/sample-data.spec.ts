import { addDays } from '../../core/dates/dates';
import { cycleFor, isInCycle } from '../../core/money/cycle';
import { rupees } from '../../core/money/money';
import { sampleData } from './sample-data';

describe('sample data', () => {
  it('holds together on every day of a year', () => {
    for (let day = 0; day < 366; day++) {
      const today = addDays('2026-12-25', day);
      const data = sampleData(today);
      const cycle = cycleFor(today, data.profile!.salaryDay);
      const spent = data.expenses.filter((expense) => isInCycle(expense.date, cycle));
      expect(spent.reduce((total, expense) => total + expense.amount, 0)).toBe(rupees(6_500));
      expect(data.habitLogs.filter((log) => log.habitId === 'gym')).toHaveLength(75);
    }
  });
});
