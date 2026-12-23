import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Space, SpacesApi } from './spaces.api';
import { SpacesStore } from './spaces.store';

const HOME: Space = { id: 'h', name: 'Casa', kind: 'HOME', role: 'OWNER' };
const WORK: Space = { id: 'w', name: 'Taller', kind: 'BUSINESS', role: 'MEMBER' };

describe('SpacesStore', () => {
  function createStore(): SpacesStore {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: SpacesApi, useValue: { mine: () => of([HOME, WORK]) } }],
    });
    const store = TestBed.inject(SpacesStore);
    store.load();
    return store;
  }

  beforeEach(() => localStorage.clear());

  it('starts with the first space and remembers the last one used', () => {
    const store = createStore();
    expect(store.current()).toEqual(HOME);

    store.select('w');
    expect(createStore().current()).toEqual(WORK);
  });

  it('falls back to another space when the current one is gone', () => {
    const store = createStore();
    store.select('w');
    store.remove('w');
    expect(store.current()).toEqual(HOME);
    store.remove('h');
    expect(store.current()).toBeNull();
  });

  it('shows a new or renamed space without duplicating it', () => {
    const store = createStore();
    store.put({ ...WORK, name: 'Almacén' });
    expect(store.spaces().map((s) => s.name)).toEqual(['Almacén', 'Casa']);
    expect(store.current()?.id).toBe('w');
  });
});
