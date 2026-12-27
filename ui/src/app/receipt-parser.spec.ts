import { matches, parseReceipt } from './receipt-parser';

const read = (...lines: string[]) => parseReceipt(lines.join('\n'));
const short = (...lines: string[]) =>
  read(...lines).lines.map((l) => `${l.name}|${l.amount} ${l.unit}|${l.total}`);

describe('parseReceipt', () => {
  it('reads the quantity in front and the weight below the name', () => {
    const receipt = read(
      'MERCADONA, S.A. A-46103834',
      'TELEFONO: 910000000',
      '20/12/2026 18:42 OP: 123456',
      'Descripción P. Unit Importe',
      '1 LECHE ENTERA 0,98',
      '6 AGUA MINERAL 1,5L 0,39 2,34',
      '1 PLATANO',
      '0,842 kg 1,99 €/kg 1,68',
      'TOTAL (€) 5,00',
      'TARJETA BANCARIA 5,00',
      '4% 7,65 0,31',
    );
    expect(receipt.lines).toEqual([
      { name: 'Leche entera', amount: 1, unit: 'ud', total: 0.98, service: false },
      { name: 'Agua mineral 1,5l', amount: 6, unit: 'ud', total: 2.34, service: false },
      { name: 'Platano', amount: 0.842, unit: 'kg', total: 1.68, service: false },
    ]);
    expect(receipt.date).toBe('2026-12-20');
    expect(receipt.merchant).toBe('Mercadona');
    expect(matches(receipt)).toBe(true);
  });

  it('reads the detail under a line that already had its price, and discounts', () => {
    const receipt = read(
      'Yogur natural 2,58 B',
      '1,29 x 2',
      'Manzana golden 1,87 A',
      '0,944 kg x 1,98 EUR/kg',
      'Café molido 250g 3,49 B',
      'Desc. Lidl Plus -0,50',
      'Total 7,44',
      'Fecha: 14.11.26',
    );
    expect(receipt.lines).toEqual([
      { name: 'Yogur natural', amount: 2, unit: 'ud', total: 2.58, service: false },
      { name: 'Manzana golden', amount: 0.944, unit: 'kg', total: 1.87, service: false },
      { name: 'Café molido 250g', amount: 1, unit: 'ud', total: 2.99, service: false },
    ]);
    expect(receipt.date).toBe('2026-11-14');
    expect(matches(receipt)).toBe(true);
  });

  it('reads «6 x (0,65)» on the line after the name', () => {
    expect(short('CERVEZA LATA 33CL', '6 x ( 0,65 ) 3,90', 'ARROZ 1,35')).toEqual([
      'Cerveza lata 33cl|6 ud|3.9',
      'Arroz|1 ud|1.35',
    ]);
  });

  it('keeps what lost its price so that someone writes it', () => {
    const receipt = read(
      'PAN 1,00',
      'DETERGENTE 595',
      'TOMATE',
      '0,614 kg 2,25 €/kg 18',
      'TOTAL 8',
    );
    expect(receipt.lines.map((l) => [l.name, l.total])).toEqual([
      ['Pan', 1],
      ['Detergente', null],
      ['Tomate', null],
    ]);
    expect(matches(receipt)).toBe(false);
  });

  it('recognises the shop and the usual services', () => {
    const receipt = read(
      'TALLERES PACO S.L.U. B12345678',
      'C/ Mayor, 3',
      'FILTRO ACEITE 12,00',
      'MANO DE OBRA 40,00',
      'TOTAL 52,00',
    );
    expect(receipt.merchant).toBe('Talleres paco');
    expect(receipt.lines.map((l) => l.service)).toEqual([false, true]);
  });

  it('finds nothing in something that is not a receipt', () => {
    expect(read('Hola, ¿qué tal?', '99/99/2026', '')).toEqual({
      lines: [],
      total: null,
      date: null,
      merchant: 'Hola, ¿qué tal',
    });
  });
});
