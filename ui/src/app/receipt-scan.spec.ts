import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { BudgetApi } from './budget.api';
import { ItemsApi } from './items.api';
import { ReadReceipt } from './receipt-parser';
import { ReceiptReader } from './receipt-reader';
import { ReceiptScan } from './receipt-scan';
import { ReceiptsApi } from './receipts.api';
import { today } from './shopping-list';
import { ShoppingApi } from './shopping.api';

describe('ReceiptScan', () => {
  const reader = { read: vi.fn() };
  const shopping = { record: vi.fn() };
  const receipts = { add: vi.fn() };
  const file = new File(['x'], 'tique.jpg', { type: 'image/jpeg' });
  let fixture: ComponentFixture<ReceiptScan>;
  let saved: number;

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
    shopping.record.mockReturnValue(of([{ id: 'p1' }, { id: 'p2' }]));
    receipts.add.mockReturnValue(of({ id: 'r1' }));
    TestBed.configureTestingModule({
      providers: [
        { provide: ReceiptReader, useValue: reader },
        { provide: ShoppingApi, useValue: shopping },
        { provide: ReceiptsApi, useValue: receipts },
        { provide: BudgetApi, useValue: { merchants: () => of([{ name: 'Lidl', total: 5 }]) } },
        { provide: ItemsApi, useValue: { search: () => of({ items: [{ name: 'Leche' }] }) } },
      ],
    });
    fixture = TestBed.createComponent(ReceiptScan);
    fixture.componentRef.setInput('spaceId', 's1');
    saved = 0;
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
    const picker = root().querySelector('input[type=file]')!;
    Object.defineProperty(picker, 'files', { value: [file] });
    picker.dispatchEvent(new Event('change'));
    await fixture.whenStable();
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
      lines: [
        { name: 'Leche', quantity: 6, unit: 'UNIT', total: 6.6, service: false },
        { name: 'Reparación', quantity: 1, unit: 'UNIT', total: 1.68, service: true },
      ],
    });
    expect(receipts.add).toHaveBeenCalledWith('s1', file, { purchaseIds: ['p1', 'p2'] });
    expect(root().textContent).toContain('dentro del presupuesto');
    expect(saved).toBe(1);
  });

  it('proposes an old receipt as a reference and warns when it does not add up', async () => {
    await scan({ lines, total: 10, date: '2025-03-02' });
    expect(modes()[1].checked).toBe(true);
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
    expect(root().textContent).toContain('La foto no se guardó');
    expect(root().querySelector('form')).toBeNull();
    expect(saved).toBe(1);
  });

  it('offers another photo when it finds nothing', async () => {
    await scan({});
    expect(root().textContent).toContain('No se ha encontrado ninguna compra');
    expect(root().querySelector('input[type=file]')).not.toBeNull();
  });
});
