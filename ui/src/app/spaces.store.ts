import { computed, inject, Injectable, signal } from '@angular/core';
import { toUiProblem, UiProblem } from './problem';
import { Space, SpacesApi } from './spaces.api';
import { readStored, writeStored } from './stored';

const STORAGE_KEY = 'almacen.espacio';

/** Mis espacios y cuál estoy viendo. Recuerda el último en este dispositivo. */
@Injectable({ providedIn: 'root' })
export class SpacesStore {
  private readonly api = inject(SpacesApi);

  readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  readonly problem = signal<UiProblem | null>(null);
  readonly spaces = signal<Space[]>([]);
  private readonly currentId = signal(readStored(STORAGE_KEY));
  readonly current = computed<Space | null>(
    () => this.spaces().find((s) => s.id === this.currentId()) ?? this.spaces()[0] ?? null,
  );

  load(): void {
    this.state.set('loading');
    this.api.mine().subscribe({
      next: (spaces) => {
        this.spaces.set(spaces);
        this.state.set('ready');
      },
      error: (err) => {
        this.problem.set(toUiProblem(err));
        this.state.set('error');
      },
    });
  }

  select(id: string): void {
    this.currentId.set(id);
    writeStored(STORAGE_KEY, id);
  }

  /** Añade o actualiza un espacio y pasa a verlo. */
  put(space: Space): void {
    this.spaces.update((all) =>
      [...all.filter((s) => s.id !== space.id), space].sort((a, b) => a.name.localeCompare(b.name)),
    );
    this.select(space.id);
  }

  remove(id: string): void {
    this.spaces.update((all) => all.filter((s) => s.id !== id));
  }
}
