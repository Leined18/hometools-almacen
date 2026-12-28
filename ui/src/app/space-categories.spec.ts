import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ItemsApi } from './items.api';
import { SpaceCategories } from './space-categories';
import { Space } from './spaces.api';

const HOME: Space = { id: 'h', name: 'Mi casa', kind: 'HOME', role: 'OWNER' };

describe('SpaceCategories', () => {
  const api = { facets: vi.fn(), deleteCategory: vi.fn() };
  let fixture: ComponentFixture<SpaceCategories>;
  let changes: number;

  function open(categories: string[]): void {
    vi.resetAllMocks();
    api.facets.mockReturnValue(of({ categories }));
    api.deleteCategory.mockReturnValue(of(undefined));
    TestBed.configureTestingModule({ providers: [{ provide: ItemsApi, useValue: api }] });
    fixture = TestBed.createComponent(SpaceCategories);
    fixture.componentRef.setInput('space', HOME);
    changes = 0;
    fixture.componentInstance.changed.subscribe(() => changes++);
    fixture.detectChanges();
    fixture.detectChanges();
  }

  const element = () => fixture.nativeElement as HTMLElement;
  const names = () => [...element().querySelectorAll('.row-main')].map((e) => e.textContent.trim());
  function click(selector: string): void {
    element().querySelector<HTMLButtonElement>(selector)!.click();
    fixture.detectChanges();
  }

  it('asks before deleting, and deletes it however it is written', () => {
    open(['Jardín', 'ropa', 'Ropa']);
    click('[aria-label="Eliminar la categoría Ropa"]');
    expect(element().textContent).toContain(
      '¿Eliminar «Ropa»? Lo que la tenga quedará sin categoría.',
    );
    expect(api.deleteCategory).not.toHaveBeenCalled();

    click('.button-danger');
    expect(api.deleteCategory).toHaveBeenCalledExactlyOnceWith('h', 'Ropa');
    expect(names()).toEqual(['Jardín']);
    expect(changes).toBe(1);
  });

  it('can be cancelled', () => {
    open(['Ropa']);
    click('.icon-danger');
    click('.button-ghost');
    expect(names()).toEqual(['Ropa']);
    expect(api.deleteCategory).not.toHaveBeenCalled();
  });

  it('keeps the category and explains it when the server refuses', () => {
    open(['Ropa']);
    api.deleteCategory.mockReturnValue(throwError(() => new Error('boom')));
    click('.icon-danger');
    click('.button-danger');
    expect(element().querySelector('[role=alert]')).not.toBeNull();
    expect(element().querySelector<HTMLButtonElement>('.button-danger')!.disabled).toBe(false);
    expect(changes).toBe(0);
  });

  it('shows nothing when there is none', () => {
    open([]);
    expect(element().textContent.trim()).toBe('');
  });
});
