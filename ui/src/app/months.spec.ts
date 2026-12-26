import { monthName, shiftMonth } from './months';

describe('months', () => {
  it('crosses the year in both directions', () => {
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-03', -2)).toBe('2026-01');
  });

  it('names the month in Spanish', () => {
    expect(monthName('2026-12')).toBe('diciembre de 2026');
  });
});
