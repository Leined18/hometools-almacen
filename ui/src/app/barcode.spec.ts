import { fingerprint, productsIn, receiptCodeIn } from './barcode';

describe('barcode', () => {
  it('keeps each product once and completes American codes', () => {
    expect(
      productsIn([
        { format: 'EAN13', text: '8480000109019' },
        { format: 'EAN13', text: '8480000109019' },
        { format: 'UPCA', text: '012345678905' },
        { format: 'EAN8', text: '96385074' },
        { format: 'QRCode', text: '8480000109019' },
      ]),
    ).toEqual(['8480000109019', '0012345678905', '96385074']);
  });

  it('takes the date and the total from the VERI*FACTU code, better than any other', () => {
    const text =
      'https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR?nif=A00000000&numserie=T1%26-492&fecha=12-05-2026&importe=8.38';
    expect(
      receiptCodeIn([
        { format: 'Code128', text: '123456789012345678901234' },
        { format: 'QRCode', text },
      ]),
    ).toEqual({ text, date: '2026-05-12', total: 8.38 });
  });

  it('understands TicketBAI', () => {
    const text =
      'https://batuz.eus/QRTBAI/?id=TBAI-00000006Y-251026-btFpwP8dcLGAF-237&s=T&nf=27174&i=4.70&cr=007';
    expect(receiptCodeIn([{ format: 'QRCode', text }])).toEqual({
      text,
      date: '2026-10-25',
      total: 4.7,
    });
  });

  it('uses the barcode to tell the receipt apart, never a survey or a misread', () => {
    const survey = { format: 'QRCode', text: 'https://agenciatributaria.gob.es.ejemplo.com/?i=5' };
    expect(receiptCodeIn([survey, { format: 'ITF', text: '1234' }])).toBeNull();
    expect(receiptCodeIn([survey, { format: 'Code128', text: '2026122000123' }])).toEqual({
      text: '2026122000123',
      date: null,
      total: null,
    });
  });

  it('hides what the code says', async () => {
    expect(await fingerprint('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
