import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { BarcodeReader } from './barcode-reader';
import { BudgetApi } from './budget.api';
import { ItemsApi } from './items.api';
import { PriceReader } from './price-reader';
import { ReadReceipt } from './receipt-parser';
import { ReceiptReader } from './receipt-reader';
import { ReceiptScan } from './receipt-scan';
import { ReceiptsApi } from './receipts.api';
import { today } from './shopping-list';
import { ShoppingApi } from './shopping.api';

describe('ReceiptScan', () => {
  const reader = { read: vi.fn() };
  const codes = { read: vi.fn() };
  const shopping = { record: vi.fn(), scanned: vi.fn(), identify: vi.fn() };
  const prices = { read: vi.fn() };
  const receipts = { add: vi.fn() };
  const putPhoto = vi.fn();
  const removePhoto = vi.fn();
  const file = new File(['x'], 'tique.jpg', { type: 'image/jpeg' });
  let fixture: ComponentFixture<ReceiptScan>;
  let saved: number;
  let picksProducts: boolean;

  beforeEach(async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
    URL.createObjectURL = vi.fn(() => 'blob:tique');
    URL.revokeObjectURL = vi.fn();
    vi.resetAllMocks();
    localStorage.clear();
    shopping.record.mockReturnValue(of([{ id: 'p1' }, { id: 'p2' }]));
    shopping.scanned.mockReturnValue(of([]));
    codes.read.mockResolvedValue([]);
    receipts.add.mockReturnValue(of({ id: 'r1' }));
    putPhoto.mockReturnValue(of({}));
    removePhoto.mockReturnValue(of({}));
    TestBed.configureTestingModule({
      providers: [
        { provide: ReceiptReader, useValue: reader },
        { provide: BarcodeReader, useValue: codes },
        { provide: ShoppingApi, useValue: shopping },
        { provide: ReceiptsApi, useValue: receipts },
        { provide: BudgetApi, useValue: { merchants: () => of([{ name: 'Lidl', total: 5 }]) } },
        { provide: PriceReader, useValue: prices },
        {
          provide: ItemsApi,
          useValue: {
            putPhoto,
            removePhoto,
            photo: () => of(new Blob(['x'])),
            search: () => of({ items: [{ name: 'Leche' }] }),
            facets: () =>
              of({ categories: ['Bebidas', 'Comida', 'Limpieza'], locations: ['Despensa'] }),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(ReceiptScan);
    fixture.componentRef.setInput('spaceId', 's1');
    fixture.componentRef.setInput('kind', 'HOME');
    saved = 0;
    picksProducts = false;
    fixture.componentInstance.saved.subscribe(() => saved++);
    await fixture.whenStable();
  });

  const root = () => fixture.nativeElement as HTMLElement;
  const modes = () => [...root().querySelectorAll<HTMLInputElement>('input[type=radio]')];

  async function scan(receipt: Partial<ReadReceipt>): Promise<void> {
    reader.read.mockResolvedValue({
      lines: [],
      total: null,
      date: null,
      merchant: null,
      ...receipt,
    });
    (button('Foto del tique') ?? button('Añadir su tique')).click();
    await fixture.whenStable();
    picksProducts = false;
    await pick(file);
  }

  async function pick(...files: File[]): Promise<void> {
    const pickers = [...root().querySelectorAll<HTMLInputElement>('input[type=file]')];
    // El de productos admite varias fotos; el del tique, una.
    const picker = pickers.find((input) => input.multiple === picksProducts)!;
    Object.defineProperty(picker, 'files', { value: files, configurable: true });
    picker.dispatchEvent(new Event('change'));
    await new Promise((done) => setTimeout(done, 20));
    await fixture.whenStable();
  }

  const button = (text: string) =>
    [...root().querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;

  /** Aquí no hay cámara: se ofrece la foto. */
  async function openCamera(): Promise<void> {
    button('Escanear productos')?.click();
    await fixture.whenStable();
    button('Empezar a escanear')?.click();
    await fixture.whenStable();
  }

  async function scanProducts(...photos: string[][]): Promise<void> {
    for (const photo of photos) {
      codes.read.mockResolvedValueOnce(photo.map((text) => ({ format: 'EAN13', text })));
    }
    await openCamera();
    picksProducts = true;
    await pick(...photos.map(() => file));
  }

  async function submit(): Promise<void> {
    root().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  const lines: ReadReceipt['lines'] = [
    { name: 'Leche', amount: 6, unit: 'ud', total: 6.6, service: false },
    { name: 'Reparación', amount: 1, unit: 'ud', total: 1.68, service: true },
  ];

  it('discounts a receipt of this month and keeps its photo', async () => {
    await scan({ lines, total: 8.28, date: today(), merchant: 'Lidl supermercados' });
    expect(modes()[0].checked).toBe(true);
    expect(root().textContent).toContain('cuadra con el tique');

    await submit();

    expect(shopping.record).toHaveBeenCalledWith('s1', {
      merchant: 'Lidl',
      purchasedOn: today(),
      counted: true,
      stocked: true,
      lines: [
        {
          name: 'Leche',
          quantity: 6,
          unit: 'UNIT',
          total: 6.6,
          service: false,
          category: null,
          location: null,
          barcode: null,
        },
        {
          name: 'Reparación',
          quantity: 1,
          unit: 'UNIT',
          total: 1.68,
          service: true,
          category: null,
          location: null,
          barcode: null,
        },
      ],
      code: null,
    });
    expect(receipts.add).toHaveBeenCalledWith('s1', file, { purchaseIds: ['p1', 'p2'] });
    expect(root().textContent).toContain('dentro del presupuesto');
    expect(saved).toBe(1);
  });

  it('proposes an old receipt as a reference and warns when it does not add up', async () => {
    await scan({ lines, total: 10, date: '2025-03-02' });
    expect(modes()[2].checked).toBe(true);
    expect(root().textContent).toContain('revisa si falta o sobra algo');

    await submit();

    expect(shopping.record.mock.calls[0][1]).toMatchObject({
      purchasedOn: '2025-03-02',
      counted: false,
    });
    expect(root().textContent).toContain('como referencia');
  });

  it('does not save lines with mistakes', async () => {
    await scan({ lines: [{ name: '', amount: 0, unit: 'ud', total: null, service: false }] });
    await submit();
    expect(shopping.record).not.toHaveBeenCalled();
    expect(root().textContent).toContain('Escribe qué es. Una cantidad mayor que cero');
  });

  it('marks the line that the server rejects', async () => {
    shopping.record.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { errors: { 'lines[1].unit': 'Se mide de otra forma' } },
          }),
      ),
    );
    await scan({ lines });
    await submit();
    const rows = root().querySelectorAll('.lines li');
    expect(rows[1].textContent).toContain('Se mide de otra forma');
    expect(rows[0].textContent).not.toContain('Se mide de otra forma');
    expect(saved).toBe(0);
  });

  it('does not repeat the purchases when only the photo fails', async () => {
    receipts.add.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    await scan({ lines });
    await submit();
    expect(root().textContent).toContain('La foto del tique no se guardó');
    expect(root().querySelector('form')).toBeNull();
    expect(saved).toBe(1);
  });

  it('trusts the code of the receipt over the text and warns when it was already recorded', async () => {
    const text = 'https://www2.agenciatributaria.gob.es/x?fecha=02-03-2025&importe=8.28';
    codes.read.mockResolvedValue([{ format: 'QRCode', text }]);
    shopping.scanned.mockReturnValue(
      of([{ merchant: 'Lidl', purchasedAt: '2025-03-02T11:00:00Z' }]),
    );
    await scan({ lines, total: 8.28, date: '2025-03-22' });

    expect(reader.read).toHaveBeenCalledWith(file, 8.28);
    expect(root().textContent).toContain('ya está apuntado, de Lidl');

    await submit();
    const sent = shopping.record.mock.calls[0][1];
    expect(sent.purchasedOn).toBe('2025-03-02');
    expect(sent.code).toMatch(/^[0-9a-f]{64}$/);
    expect(shopping.scanned).toHaveBeenCalledWith('s1', sent.code);
  });

  it('keeps at least the total when only the code can be read', async () => {
    codes.read.mockResolvedValue([
      { format: 'QRCode', text: 'https://batuz.eus/QRTBAI/?id=TBAI-X-020325-a-1&i=12.5' },
    ]);
    await scan({ total: 12.5 });
    await submit();
    expect(shopping.record.mock.calls[0][1].lines).toEqual([
      {
        name: 'Compra',
        quantity: 1,
        unit: 'UNIT',
        total: 12.5,
        service: true,
        category: null,
        location: null,
        barcode: null,
      },
    ]);
  });

  it('reads the receipt even if the code reader fails', async () => {
    codes.read.mockRejectedValue(new Error('sin lector'));
    await scan({ lines });
    expect(root().querySelectorAll('.lines li').length).toBe(2);
  });

  it('adds products by their barcode and counts the repeated ones', async () => {
    shopping.identify.mockImplementation((_: string, code: string) =>
      of(
        code === '8480000109019'
          ? { name: 'Leche', unit: 'UNIT', price: null, known: true }
          : { name: null, unit: 'UNIT', price: null, known: false },
      ),
    );
    await scanProducts(['8480000109019', '8410000000001'], ['8480000109019']);
    button('Revisar lo escaneado').click();
    await fixture.whenStable();
    expect(root().querySelectorAll('.lines li').length).toBe(2);
    expect(shopping.identify).toHaveBeenCalledTimes(2);

    await submit();
    expect(shopping.record).not.toHaveBeenCalled();
    const name = root().querySelectorAll<HTMLInputElement>('.name')[1];
    name.value = 'Nata';
    name.dispatchEvent(new Event('input'));
    await submit();

    expect(shopping.record.mock.calls[0][1].lines).toMatchObject([
      { name: 'Leche', quantity: 2, barcode: '8480000109019' },
      { name: 'Nata', quantity: 1, barcode: '8410000000001' },
    ]);
  });

  it('counts a product seen again by the camera while its name is still loading', async () => {
    await openCamera();
    const name = new Subject<{ name: string; unit: string; price: null }>();
    shopping.identify.mockReturnValue(name);
    fixture.componentInstance['scanned']('8480000109019');
    fixture.componentInstance['scanned']('8480000109019');
    await Promise.resolve();
    name.next({ name: 'Leche', unit: 'UNIT', price: null });
    await fixture.whenStable();
    await vi.waitFor(() => expect(root().textContent).toContain('Leche: 2'));
    expect(shopping.identify).toHaveBeenCalledTimes(1);
  });

  const MILK = {
    name: 'Leche',
    unit: 'UNIT',
    category: 'Bebidas',
    location: null,
    price: 0.9,
    known: true,
  };
  const type = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  it('proposes the last price, which follows the quantity until another is typed', async () => {
    shopping.identify.mockReturnValue(of(MILK));
    await scanProducts(['8480000109019'], ['8480000109019']);
    const paid = () => root().querySelector<HTMLInputElement>('.current-price')!;
    expect(paid().value).toBe('1,80');
    expect(root().textContent).toContain('lo que costó la última vez');

    type(paid(), '2,10');
    await scanProducts(['8480000109019']);
    expect(paid().value).toBe('2,10');
    expect(root().textContent).not.toContain('lo que costó la última vez');
  });

  it('puts the price of the label on the last product', async () => {
    shopping.identify.mockReturnValue(of(MILK));
    await scanProducts(['8480000109019'], ['8480000109019']);
    const scan = fixture.componentInstance as unknown as Record<string, unknown>;
    scan['camera'] = () => ({ capture: () => document.createElement('canvas') });

    prices.read.mockResolvedValue(null);
    await fixture.componentInstance['readPrice']();
    await fixture.whenStable();
    expect(root().textContent).toContain('No se ve ningún precio');

    prices.read.mockResolvedValue(1.25);
    await fixture.componentInstance['readPrice']();
    await fixture.whenStable();
    expect(root().querySelector<HTMLInputElement>('.current-price')!.value).toBe('2,50');
    expect(root().textContent).not.toContain('No se ve ningún precio');
  });

  it('saves the category and the place chosen for a product', async () => {
    shopping.identify.mockReturnValue(of(MILK));
    await scanProducts(['8480000109019']);
    button('Revisar lo escaneado').click();
    await fixture.whenStable();
    button('Bebidas').click();
    await fixture.whenStable();
    button('Comida').click();
    type(root().querySelector('[formControlName=location]')!, ' despensa');
    await fixture.whenStable();
    expect(root().querySelector('.place')!.textContent).toContain('Comida');

    await submit();
    expect(shopping.record.mock.calls[0][1].lines).toMatchObject([
      { name: 'Leche', category: 'Comida', location: 'Despensa', total: 0.9 },
    ]);
  });

  it('puts what is scanned in the place chosen at the start, and changing it leaves the rest', async () => {
    shopping.identify.mockImplementation((_: string, code: string) =>
      of({ ...MILK, name: code === '8480000109019' ? 'Leche' : null }),
    );
    const place = () => root().querySelector<HTMLInputElement>('[formControlName=location]')!;
    button('Escanear productos').click();
    await fixture.whenStable();
    button('Limpieza').click();
    type(place(), 'Despensa');
    await scanProducts(['8480000109019']);
    expect(root().querySelector('.session')!.textContent).toContain('Limpieza · Despensa');

    button('Cambiar').click();
    await fixture.whenStable();
    type(place(), 'Baño');
    await scanProducts(['8410000000001']);
    // Lo que nadie conoce se nombra sin salir de la cámara.
    type(root().querySelector('.current-name')!, 'Lejía');
    button('Revisar lo escaneado').click();
    await fixture.whenStable();
    expect(modes()[1].checked).toBe(true);
    await submit();
    expect(shopping.record.mock.calls[0][1]).toMatchObject({
      counted: false,
      stocked: true,
      lines: [
        { name: 'Leche', category: 'Limpieza', location: 'Despensa' },
        { name: 'Lejía', category: 'Limpieza', location: 'Baño' },
      ],
    });
  });

  it('goes straight to scanning when it is opened from a box', async () => {
    fixture = TestBed.createComponent(ReceiptScan);
    fixture.componentRef.setInput('spaceId', 's1');
    fixture.componentRef.setInput('kind', 'HOME');
    fixture.componentRef.setInput('where', { category: null, location: 'Despensa' });
    await fixture.whenStable();
    expect(root().querySelector<HTMLInputElement>('[formControlName=location]')!.value).toBe(
      'Despensa',
    );
  });

  it('keeps the photo of the catalog, and one failing does not repeat the purchases', async () => {
    shopping.identify.mockImplementation((_: string, code: string) =>
      of({ ...MILK, name: code, catalogPhoto: 'AQID' }),
    );
    shopping.record.mockReturnValue(
      of([
        { id: 'p1', itemId: 'i1' },
        { id: 'p2', itemId: 'i2' },
      ]),
    );
    putPhoto.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })));
    await scanProducts(['8480000109019'], ['3017620422003']);
    button('Revisar lo escaneado').click();
    await fixture.whenStable();
    expect(root().querySelectorAll('img.shot')).toHaveLength(2);

    await submit();
    const picture = 'data:image/jpeg;base64,AQID';
    expect(putPhoto.mock.calls).toEqual([
      ['i1', picture, true],
      ['i2', picture, true],
    ]);
    expect(shopping.record).toHaveBeenCalledTimes(1);
    expect(root().textContent).toContain('La foto de 8480000109019 no se guardó');
    expect(saved).toBe(1);
  });

  it('shows the photo that a product already has and does not save it again', async () => {
    shopping.identify.mockReturnValue(of({ ...MILK, photo: { id: 'f1', fromCatalog: false } }));
    await scanProducts(['8480000109019']);
    button('Revisar lo escaneado').click();
    await fixture.whenStable();
    expect(root().querySelector('.shot img')).not.toBeNull();
    await submit();
    expect(putPhoto).not.toHaveBeenCalled();
  });

  it('says that a photo is not wanted, so the app does not look for it later', async () => {
    shopping.identify.mockReturnValue(of({ ...MILK, catalogPhoto: 'AQID' }));
    shopping.record.mockReturnValue(of([{ id: 'p1', itemId: 'i1' }]));
    await scanProducts(['8480000109019']);
    button('Revisar lo escaneado').click();
    await fixture.whenStable();
    root().querySelector<HTMLButtonElement>('button.place')!.click();
    await fixture.whenStable();
    button('No guardar esta foto').click();
    await submit();
    expect(putPhoto).not.toHaveBeenCalled();
    expect(removePhoto).toHaveBeenCalledWith('i1');
  });

  it('says when a photo has no barcode', async () => {
    await scanProducts([]);
    expect(root().textContent).toContain('No se ve ningún código de barras');
  });

  it('offers another photo when it finds nothing', async () => {
    await scan({});
    expect(root().textContent).toContain('No se ha encontrado ninguna compra');
    expect(button('Foto del tique')).toBeTruthy();
  });

  it('joins what was scanned with its receipt, which says the day, how many and how much', async () => {
    shopping.identify.mockReturnValue(of(MILK));
    await scanProducts(['8480000109019']);
    button('Revisar lo escaneado').click();
    await fixture.whenStable();
    const today = new Date().toLocaleDateString('sv');
    await scan({ lines, total: 8.28, date: today, merchant: 'LIDL' });

    await submit();
    expect(shopping.record.mock.calls[0][1]).toMatchObject({ purchasedOn: today, counted: true });
    expect(shopping.record.mock.calls[0][1].lines).toMatchObject([
      { name: 'Leche', quantity: 6, total: 6.6, barcode: '8480000109019' },
      { name: 'Reparación', total: 1.68, service: true },
    ]);
  });
});
