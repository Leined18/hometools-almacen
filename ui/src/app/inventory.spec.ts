import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Inventory } from './inventory';
import { Item, NO_FACETS } from './items.api';
import { Space } from './spaces.api';
import { stubDialogs } from './testing/dialogs';

const RICE = {
  id: 'i1',
  spaceId: 's1',
  number: 1,
  name: 'Arroz',
  category: 'Comida',
  tags: ['nivel1'],
  location: 'Cocina',
  notes: 'Integral',
  quantity: 2,
  unit: 'UNIT',
  minQuantity: 1,
  price: 1.2,
  customValues: { f1: 'x' },
  expiries: [],
  low: false,
  photo: null,
  version: 4,
} as unknown as Item;

const PLACE = { id: 'p1', name: 'Cocina', picture: 'FRIDGE', photoId: null, photos: [] };

describe('Inventory', () => {
  let fixture: ComponentFixture<Inventory>;
  let http: HttpTestingController;
  const root = () => fixture.nativeElement as HTMLElement;
  const settle = () => new Promise((done) => setTimeout(done, 5)).then(() => fixture.whenStable());

  /** Contesta a lo que haya preguntado: siempre lo mismo. */
  async function answer(items: Item[] = [RICE]): Promise<string[]> {
    await settle();
    const asked = http.match((r) => r.method === 'GET').filter((call) => !call.cancelled);
    const urls = asked.map(({ request }) => request.urlWithParams);
    for (const call of asked) {
      const { url } = call.request;
      if (url.endsWith('/facets')) {
        call.flush({
          ...NO_FACETS,
          categories: ['Comida', 'Vajilla'],
          locations: ['Baño', 'Cocina'],
          shelves: [
            { location: 'Cocina', category: 'Comida', items: 1 },
            { location: 'Cocina', category: 'Vajilla', items: 2 },
          ],
        });
      } else if (url.endsWith('/items')) {
        call.flush({ items, page: 0, size: 24, totalItems: items.length, totalPages: 1 });
      } else if (url.endsWith('/budget')) {
        call.flush(null);
      } else if (url.endsWith('/places')) {
        call.flush([PLACE]);
      } else {
        call.flush([]);
      }
    }
    await settle();
    return urls;
  }

  function button(text: string): HTMLButtonElement {
    const found = [...root().querySelectorAll('button')].find((b) => b.textContent?.includes(text));
    expect(found, text).toBeTruthy();
    return found!;
  }

  beforeEach(async () => {
    sessionStorage.clear();
    stubDialogs();
    document.elementFromPoint = () => null;
    window.matchMedia = vi.fn(() => ({ matches: true }) as MediaQueryList);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Inventory);
    fixture.componentRef.setInput('space', {
      id: 's1',
      name: 'Casa',
      kind: 'HOME',
      role: 'OWNER',
    } as Space);
    fixture.componentRef.setInput('fields', []);
    await answer();
  });

  it('starts with a box for each place and shows what is inside when it is opened', async () => {
    expect(root().querySelectorAll('ht-place-boxes .open:not(.add)')).toHaveLength(3);
    expect(root().querySelector('.item')).toBeNull();

    button('Cocina').click();
    expect((await answer()).join()).toContain('location=Cocina');
    expect(root().querySelector('ht-place-boxes')).toBeNull();
    expect(root().querySelector('.item-name')!.textContent).toContain('Arroz');

    button('Vajilla').click();
    expect((await answer([])).join()).toContain('category=Vajilla&location=Cocina');

    button('Todos los lugares').click();
    await answer();
    expect(root().querySelector('ht-place-boxes')).not.toBeNull();
  });

  it('moves what is dropped on a place without touching anything else, and can undo it', async () => {
    button('Cocina').click();
    await answer();
    const pointer = (type: string, x: number, y: number) =>
      new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, button: 0 });
    const down = Object.assign(pointer('pointerdown', 0, 0), {
      pointerId: 1,
      isPrimary: true,
      pointerType: 'mouse',
    });
    root().querySelector('.item-open')!.dispatchEvent(down);
    window.dispatchEvent(Object.assign(pointer('pointermove', 40, 40), { pointerId: 1 }));
    await settle();
    const target = root().querySelector('[data-place="Baño"]');
    expect(target).not.toBeNull();
    document.elementFromPoint = () => target;
    window.dispatchEvent(Object.assign(pointer('pointerup', 60, 60), { pointerId: 1 }));
    await settle();

    const move = http.expectOne({ method: 'PUT', url: 'api/v1/items/i1' });
    expect(move.request.headers.get('If-Match')).toBe('"4"');
    expect(move.request.body).toEqual({
      name: 'Arroz',
      category: 'Comida',
      tags: ['nivel1'],
      location: 'Baño',
      notes: 'Integral',
      quantity: 2,
      unit: 'UNIT',
      minQuantity: 1,
      price: 1.2,
      customValues: { f1: 'x' },
      expiries: [],
    });
    move.flush({ ...RICE, location: 'Baño', version: 5 });
    await answer([]);

    button('Deshacer').click();
    const undo = http.expectOne({ method: 'PUT', url: 'api/v1/items/i1' });
    expect(undo.request.headers.get('If-Match')).toBe('"5"');
    expect(undo.request.body.location).toBe('Cocina');
  });

  it('adds a place, changes how it looks and removes it without leaving the boxes', async () => {
    button('Añadir lugar').click();
    await settle();
    const form = root().querySelector('ht-place-form')!;
    const name = form.querySelector('input')!;
    name.value = 'Trastero';
    name.dispatchEvent(new Event('input'));
    button('Estantería').click();
    await settle();
    form.querySelector('form')!.dispatchEvent(new Event('submit'));
    const add = http.expectOne({ method: 'POST', url: 'api/v1/spaces/s1/places' });
    expect(add.request.body).toEqual({ name: 'Trastero', picture: 'SHELF' });
    add.flush({ id: 'p2', name: 'Trastero', picture: 'SHELF', photoId: null, photos: [] });
    await answer();
    expect(root().querySelector('ht-place-form')).toBeNull();

    root().querySelector<HTMLElement>('[aria-label^="Cambiar el nombre"]')!.click();
    await settle();
    button('Cajón').click();
    await settle();
    root().querySelector('ht-place-form form')!.dispatchEvent(new Event('submit'));
    const edit = http.expectOne({ method: 'PUT', url: 'api/v1/spaces/s1/places/p1' });
    expect(edit.request.body).toEqual({ name: 'Cocina', picture: 'DRAWER' });
    edit.flush({ ...PLACE, picture: 'DRAWER' });
    await answer();

    root().querySelector<HTMLElement>('[aria-label="Eliminar el lugar Cocina"]')!.click();
    await settle();
    root().querySelector<HTMLElement>('ht-place-removal .button-danger')!.click();
    http.expectOne({ method: 'DELETE', url: 'api/v1/spaces/s1/places/p1' }).flush(null);
    await answer();
    expect(root().querySelector('ht-place-removal')).toBeNull();
  });

  it('is still in the same place after reloading', async () => {
    button('Cocina').click();
    await answer();
    fixture.destroy();
    fixture = TestBed.createComponent(Inventory);
    fixture.componentRef.setInput('space', { id: 's1', name: 'Casa', kind: 'HOME' } as Space);
    fixture.componentRef.setInput('fields', []);
    await answer();
    expect(root().querySelector('.box-header h3')!.textContent).toContain('Cocina');
  });
});
