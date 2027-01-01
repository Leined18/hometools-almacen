import { withReceipt } from './receipt-merge';

const line = (name: string, amount = '1', total = '') => ({ name, amount, total });

describe('withReceipt', () => {
  it('puts what the receipt says into what was scanned, and adds the rest', () => {
    const scanned = [line('Yogur natural'), line('Leche semidesnatada'), line('Leche entera')];
    const printed = [line('LECHE ENT', '6', '5,40'), line('PAN BARRA', '1', '0,90')];
    expect(withReceipt(scanned, printed)).toEqual([
      line('Yogur natural'),
      line('Leche semidesnatada'),
      line('Leche entera', '6', '5,40'),
      line('PAN BARRA', '1', '0,90'),
    ]);
  });

  it('does not use the same product for two lines', () => {
    const merged = withReceipt([line('Leche')], [line('LECHE A'), line('LECHE B')]);
    expect(merged).toHaveLength(2);
  });
});
