import { costOf, formatQuantity, inputUnitFor, parseAmount, toAmount } from './units';

describe('units', () => {
  it('reads what people type and rejects what cannot be stored', () => {
    expect(parseAmount('1,5', 'kg')).toBe(1500);
    expect(parseAmount('1.001', 'l')).toBe(1001);
    expect(parseAmount('3', 'ud')).toBe(3);
    for (const [text, unit] of [
      ['1,5', 'ud'],
      ['-1', 'ud'],
      ['', 'g'],
      ['1001', 'kg'],
      ['0,0001', 'kg'],
    ] as const) {
      expect(parseAmount(text, unit)).toBeNull();
    }
  });

  it('shows the most natural unit and goes back to the same quantity', () => {
    expect(formatQuantity(1, 'UNIT')).toBe('1 ud.');
    expect(formatQuantity(250, 'GRAM')).toBe('250 g');
    expect(formatQuantity(1500, 'MILLILITER')).toBe('1,5 l');
    const shown = inputUnitFor(1234, 'GRAM');
    expect(parseAmount(toAmount(1234, shown), shown)).toBe(1234);
  });

  it('prices kilos and litres', () => {
    expect(costOf(8.5, 250, 'GRAM')).toBe(2.13);
    expect(costOf(1.1, 3, 'UNIT')).toBe(3.3);
    expect(costOf(null, 3, 'UNIT')).toBeNull();
  });
});
