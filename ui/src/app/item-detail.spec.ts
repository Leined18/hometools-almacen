import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ItemDetail } from './item-detail';
import { Item, ItemsApi } from './items.api';

describe('ItemDetail', () => {
  const api = { photo: vi.fn(), putPhoto: vi.fn(), removePhoto: vi.fn() };
  const item = {
    id: 'i1',
    name: 'Leche',
    quantity: 1,
    unit: 'UNIT',
    price: null,
    expiries: [],
    customValues: {},
    photo: { id: 'f1', fromCatalog: true },
    updatedAt: '2026-12-27T10:00:00Z',
  } as unknown as Item;

  beforeEach(() => {
    vi.resetAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:foto');
    URL.revokeObjectURL = vi.fn();
    api.photo.mockReturnValue(of(new Blob(['x'])));
    TestBed.configureTestingModule({ providers: [{ provide: ItemsApi, useValue: api }] });
  });

  async function show(shown: Item) {
    const fixture = TestBed.createComponent(ItemDetail);
    fixture.componentRef.setInput('item', shown);
    fixture.componentRef.setInput('fields', []);
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('credits the catalog, and lets the photo go when it is removed', async () => {
    const { fixture, root } = await show(item);
    expect(root.querySelector('img')!.getAttribute('src')).toBe('blob:foto');
    expect(root.textContent).toContain('Open Food Facts');

    const bare = { ...item, photo: null };
    api.removePhoto.mockReturnValue(of(bare));
    const changed: Item[] = [];
    fixture.componentInstance.changed.subscribe((saved) => changed.push(saved));
    [...root.querySelectorAll('button')].find((b) => b.textContent!.includes('Quitar'))!.click();
    expect(changed).toEqual([bare]);

    fixture.componentRef.setInput('item', bare);
    await fixture.whenStable();
    expect(root.querySelector('img')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto');
  });

  it('works without the photo when it cannot be brought', async () => {
    api.photo.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    const { root } = await show(item);
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('Cambiar la foto');
  });
});
