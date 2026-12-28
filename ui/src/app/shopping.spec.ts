import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Shopping } from './shopping';
import { ShoppingEntry } from './shopping.api';
import { Space } from './spaces.api';

const entry = (name: string, change: Partial<ShoppingEntry> = {}) =>
  ({
    id: name,
    name,
    category: null,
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

describe('Shopping', () => {
  let fixture: ComponentFixture<Shopping>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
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
        entry('Leche'),
        entry('Botas', { list: 'CLOTHES', category: 'Calzado', detail: 'Talla 42' }),
        entry('Sofá', { list: 'FURNITURE', later: true }),
      ]);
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

  it('shows each list with its own classes and adds where you are', () => {
    expect(names()).toEqual(['Leche']);
    click('Ropa');
    expect(names()).toEqual(['Botas']);
    expect(page().textContent).toContain('Talla 42');
    expect(page().querySelector('.classes')!.textContent).toContain('Pantalones');

    click('Pantalones');
    expect(names()).toEqual([]);
    click('Compras futuras');
    click('Pantalones');
    quickAdd('Vaqueros');
    const request = http.expectOne('api/v1/spaces/s1/shopping');
    expect(request.request.body).toEqual({
      name: 'Vaqueros',
      list: 'CLOTHES',
      later: true,
      category: 'Pantalones',
    });
  });

  it('opens a business in its own lists', () => {
    fixture.componentRef.setInput('space', { id: 's1', name: 'Taller', kind: 'BUSINESS' } as Space);
    fixture.detectChanges();
    const lists = page().querySelector('.lists')!.textContent!;
    expect(lists).toContain('Mercancía');
    expect(lists).not.toContain('Comida');
    quickAdd('Cajas');
    const request = http.expectOne(
      (r) => r.method === 'POST' && r.url === 'api/v1/spaces/s1/shopping',
    );
    expect(request.request.body.list).toBe('STOCK');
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
