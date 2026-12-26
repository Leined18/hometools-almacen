import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ReceiptDialog } from './receipt-dialog';
import { ReceiptsApi } from './receipts.api';

describe('ReceiptDialog', () => {
  const api = { add: vi.fn(), get: vi.fn(), remove: vi.fn() };
  let fixture: ComponentFixture<ReceiptDialog>;
  let changes: string[];

  beforeEach(async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
    URL.createObjectURL = vi.fn(() => 'blob:tique');
    URL.revokeObjectURL = vi.fn();
    vi.clearAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: ReceiptsApi, useValue: api }] });
    fixture = TestBed.createComponent(ReceiptDialog);
    fixture.componentRef.setInput('spaceId', 's1');
    changes = [];
    fixture.componentInstance.changed.subscribe((message) => changes.push(message));
    await fixture.whenStable();
  });

  const root = () => fixture.nativeElement as HTMLElement;

  async function choose(file: File): Promise<void> {
    Object.defineProperty(root().querySelector('input[type=file]'), 'files', { value: [file] });
    root().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('joins the ticket to the purchase and the others that were chosen', async () => {
    api.add.mockReturnValue(of({ id: 'r1' }));
    fixture.componentInstance.attach('Pan', { purchaseIds: ['p1'] }, [
      { id: 'p2', name: 'Sal' },
      { id: 'p3', name: 'Café' },
    ]);
    await fixture.whenStable();
    root().querySelectorAll<HTMLInputElement>('input[type=checkbox]')[1].click();

    const file = new File(['%PDF-'], 'tique.pdf', { type: 'application/pdf' });
    await choose(file);

    expect(api.add).toHaveBeenCalledWith('s1', file, { purchaseIds: ['p1', 'p3'] });
    expect(changes).toEqual(['Tique guardado']);
  });

  it('asks for a file and refuses a large PDF', async () => {
    fixture.componentInstance.attach('Pan', { purchaseIds: ['p1'] });
    await fixture.whenStable();
    root().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(root().textContent).toContain('Elige una foto o un PDF');

    const large = new File(['%PDF-'], 'tique.pdf', { type: 'application/pdf' });
    Object.defineProperty(large, 'size', { value: 6 * 1024 * 1024 });
    await choose(large);
    expect(root().textContent).toContain('no puede pasar de 5 MB');
    expect(api.add).not.toHaveBeenCalled();
  });

  it('shows a photo, offers a PDF to download and frees the memory on closing', async () => {
    api.get.mockReturnValue(of(new Blob(['x'], { type: 'image/jpeg' })));
    fixture.componentInstance.view('Pan', 'r1');
    await fixture.whenStable();
    expect(root().querySelector('img')!.alt).toBe('Tique de Pan');

    api.get.mockReturnValue(of(new Blob(['x'], { type: 'application/pdf' })));
    fixture.componentInstance.view('Pan', 'r2');
    await fixture.whenStable();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:tique');
    expect(root().querySelector('a')!.getAttribute('download')).toBe('tique.pdf');
  });

  it('asks before removing it', async () => {
    api.get.mockReturnValue(of(new Blob(['x'], { type: 'image/jpeg' })));
    api.remove.mockReturnValue(of(undefined));
    fixture.componentInstance.view('Pan', 'r1');
    await fixture.whenStable();
    root().querySelector<HTMLButtonElement>('.button-danger-ghost')!.click();
    await fixture.whenStable();
    expect(api.remove).not.toHaveBeenCalled();

    root().querySelector<HTMLButtonElement>('.button-danger')!.click();
    expect(api.remove).toHaveBeenCalledWith('r1');
    expect(changes).toEqual(['Tique quitado']);
  });
});
