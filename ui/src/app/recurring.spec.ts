import { RecurringExpense } from './budget.api';
import { chargeDates, monthlyCost } from './recurring';

describe('recurring expenses', () => {
  it('spreads the ones that are not monthly', () => {
    const expense = (amount: number, everyMonths: number) =>
      ({ amount, everyMonths }) as RecurringExpense;
    expect(monthlyCost([expense(30, 1), expense(120, 12), expense(50, 2)])).toBe(65);
  });

  it('accepts this month when new and only what is to come when changed', () => {
    const now = new Date(2026, 11, 31);
    expect(chargeDates(false, now)).toEqual({ min: '2026-12-01', max: '2027-12-31' });
    expect(chargeDates(true, now).min).toBe('2027-01-01');
  });
});
