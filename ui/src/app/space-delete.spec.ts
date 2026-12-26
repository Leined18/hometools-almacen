import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ItemsApi } from './items.api';
import { describeLosses, SpaceDelete } from './space-delete';
import { Space, SpacesApi } from './spaces.api';
import { SpacesStore } from './spaces.store';

const HOME: Space = { id: 'h', name: 'Mi casa', kind: 'HOME', role: 'OWNER' };

describe('SpaceDelete', () => {
  const api = { delete: vi.fn(), members: vi.fn() };
  const store = { remove: vi.fn() };
  let fixture: ComponentFixture<SpaceDelete>;
  let deleted: number;

  beforeEach(() => {
    vi.resetAllMocks();
    api.members.mockReturnValue(of([{}, {}]));
    api.delete.mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        { provide: SpacesApi, useValue: api },
        { provide: ItemsApi, useValue: { count: () => of(3) } },
        { provide: SpacesStore, useValue: store },
      ],
    });
    fixture = TestBed.createComponent(SpaceDelete);
    fixture.componentRef.setInput('space', HOME);
    deleted = 0;
    fixture.componentInstance.deleted.subscribe(() => deleted++);
    fixture.detectChanges();
  });

  const element = () => fixture.nativeElement as HTMLElement;
  const submit = () => element().querySelector<HTMLButtonElement>('[type=submit]')!;
  function type(text: string): void {
    const input = element().querySelector('input')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('says what will be lost', () => {
    expect(element().textContent).toContain('Contiene 3 objetos.');
    expect(element().textContent).toContain('Otra persona también dejará de verlo.');
  });

  it('does not delete until the name is written', () => {
    expect(submit().disabled).toBe(true);
    type('Mi');
    expect(submit().disabled).toBe(true);
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(api.delete).not.toHaveBeenCalled();

    type(' mi  CASA ');
    submit().click();
    expect(api.delete).toHaveBeenCalledExactlyOnceWith('h');
    expect(store.remove).toHaveBeenCalledWith('h');
    expect(deleted).toBe(1);
  });

  it('keeps the space and explains it when the server refuses', () => {
    api.delete.mockReturnValue(throwError(() => new Error('boom')));
    type('Mi casa');
    submit().click();
    fixture.detectChanges();
    expect(store.remove).not.toHaveBeenCalled();
    expect(deleted).toBe(0);
    expect(element().querySelector('[role=alert]')).not.toBeNull();
    expect(submit().disabled).toBe(false);
  });
});

describe('describeLosses', () => {
  it('only mentions what there is', () => {
    expect(describeLosses(0, 0)).toBeNull();
    expect(describeLosses(1, 0)).toBe('Contiene 1 objeto.');
    expect(describeLosses(0, 2)).toBe('Otras 2 personas también dejarán de verlo.');
  });
});
