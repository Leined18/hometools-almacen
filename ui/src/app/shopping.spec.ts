import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Shopping } from './shopping';
import { ShoppingEntry } from './shopping.api';
import { Space } from './spaces.api';
import { stubDialogs } from './testing/dialogs';

const entry = (name: string, change: Partial<ShoppingEntry> = {}) =>
  ({
    id: name,
    name,
    category: null,
    tags: [],
    price: null,
    location: null,
    quantity: 1,
    unit: 'UNIT',
    estimate: null,
    priority: 'NORMAL',
    later: false,
    list: 'GROCERIES',
    detail: null,
    ...change,
  }) as ShoppingEntry;

const LISTS = [
  { code: 'GROCERIES', name: 'Comida y utensilios', icon: 'basket', usual: true },
  { code: 'CLOTHES', name: 'Ropa', icon: 'shirt', usual: false },
  { code: 'FURNITURE', name: 'Muebles', icon: 'sofa', usual: false },
];

describe('Shopping', () => {
  let fixture: ComponentFixture<Shopping>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    stubDialogs();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Shopping);
    fixture.componentRef.setInput('space', { id: 's1', name: 'Casa', kind: 'HOME' } as Space);
    fixture.detectChanges();
    http
      .expectOne('api/v1/spaces/s1/shopping')
      .flush([
        entry('Leche', { price: 1.2, estimate: 1.2, version: 3 }),
        entry('Pan'),
        entry('Botas', { list: 'CLOTHES', category: 'Calzado', detail: 'Talla 42' }),
        entry('Sofá', { list: 'FURNITURE', later: true }),
      ]);
    http.expectOne('api/v1/spaces/s1/lists').flush(LISTS);
    http
      .match(() => true)
      .forEach((request) => request.flush(null, { status: 404, statusText: 'Not Found' }));
    fixture.detectChanges();
  });

  function click(text: string): void {
    const button = [...page().querySelectorAll('button')].find((b) =>
      b.textContent?.includes(text),
    );
    expect(button, text).toBeTruthy();
    button!.click();
    fixture.detectChanges();
  }
  const names = () =>
    [...page().querySelectorAll('.entry-name')].map((name) => name.textContent?.trim());
  function quickAdd(name: string): void {
    page().querySelector<HTMLInputElement>('.quick input')!.value = name;
    page().querySelector<HTMLButtonElement>('.quick [type=submit]')!.click();
  }

  it('shows each list with the labels in use and adds where you are', () => {
    expect(names()).toEqual(['Leche', 'Pan']);
    click('Ropa');
    expect(names()).toEqual(['Botas']);
    expect(page().textContent).toContain('Talla 42');
    expect(page().textContent).not.toContain('Pantalones');

    click('Compras futuras');
    quickAdd('Vaqueros');
    const request = http.expectOne('api/v1/spaces/s1/shopping');
    expect(request.request.body).toEqual({
      name: 'Vaqueros',
      list: 'CLOTHES',
      later: true,
      category: null,
    });
  });

  it('turns to the next list and stays there after reloading', () => {
    page().querySelector<HTMLElement>('[aria-label="Lista siguiente"]')!.click();
    fixture.detectChanges();
    expect(page().querySelector('.page h3')!.textContent).toBe('Ropa');
    expect(page().querySelector('.page')!.getAttribute('data-turn')).toBe('next');
    expect(sessionStorage.getItem('almacen.lista')).toBe('"CLOTHES"');
  });

  it('creates a proposed list with one tap', () => {
    page().querySelector<HTMLElement>('[aria-label="Añadir lista"]')!.click();
    fixture.detectChanges();
    click('Limpieza y hogar');
    const request = http.expectOne({ method: 'POST', url: 'api/v1/spaces/s1/lists' });
    expect(request.request.body).toEqual({
      name: 'Limpieza y hogar',
      icon: 'drop',
      template: 'CLEANING',
    });
  });

  it('buys at once what is chosen from any list', () => {
    page().querySelector<HTMLElement>('[aria-label="Comprar ahora Leche"]')!.click();
    fixture.detectChanges();
    click('Ropa');
    page().querySelector<HTMLElement>('[aria-label="Comprar ahora Botas"]')!.click();
    fixture.detectChanges();
    const bar = page().querySelector('.basket')!;
    expect(bar.textContent).toContain('2 elegidas');
    expect(bar.textContent).toContain('1.20');

    click('Comprado');
    const request = http.expectOne('api/v1/shopping/Leche/purchase');
    expect(request.request.body).toMatchObject({ quantity: 1, total: 1.2 });
    fixture.detectChanges();
    expect(page().querySelector('.basket')).toBeNull();
  });

  it('changes the price euro by euro and saves it once', () => {
    vi.useFakeTimers();
    const arrow = (name: string, label: string) =>
      page()
        .querySelector<HTMLElement>(`[aria-label="Precio de ${name}"] [aria-label="${label}"]`)!
        .click();
    arrow('Leche', 'Un euro más');
    arrow('Leche', 'Un euro más');
    fixture.detectChanges();
    expect(page().querySelector('.price')!.textContent).toContain('3.20');
    http.expectNone((r) => r.method === 'PUT');
    vi.advanceTimersByTime(1000);
    const saved = http.expectOne({ method: 'PUT', url: 'api/v1/shopping/Leche' });
    expect(saved.request.headers.get('If-Match')).toBe('"3"');
    expect(saved.request.body).toMatchObject({ name: 'Leche', list: 'GROCERIES', price: 3.2 });

    arrow('Pan', 'Un euro más');
    vi.advanceTimersByTime(1000);
    const first = http.expectOne({ method: 'PUT', url: 'api/v1/shopping/Pan' });
    expect(first.request.body.price).toBe(1);
    vi.useRealTimers();
  });

  it('says in which list something already is', () => {
    quickAdd('sofa');
    http
      .expectOne('api/v1/spaces/s1/shopping')
      .flush({ detail: 'ya está' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(page().querySelector('.quick-error')!.textContent).toContain(
      '«Sofá» ya está en Muebles, en compras futuras',
    );
  });
});
