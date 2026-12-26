import { expiryLabel, isExpiring } from './expiry';

describe('expiry', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 28, 23, 30));
  });
  afterEach(() => vi.useRealTimers());

  it('says how long is left only when it is close', () => {
    expect(expiryLabel('2026-12-27')).toBe('Caducado');
    expect(expiryLabel('2026-12-28')).toBe('Caduca hoy');
    expect(expiryLabel('2026-12-29')).toBe('Caduca mañana');
    expect(expiryLabel('2027-01-04')).toBe('Caduca en 7 días');
    expect(expiryLabel('2027-01-05')).toBe('');
  });

  it('warns with the first date', () => {
    const on = (expiresOn: string) => ({ expiries: [{ expiresOn, quantity: 1 }] });
    expect(isExpiring({ expiries: [] })).toBe(false);
    expect(isExpiring(on('2027-01-04'))).toBe(true);
    expect(isExpiring(on('2027-01-05'))).toBe(false);
  });
});
