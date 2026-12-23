import { computed, inject, Injectable, signal } from '@angular/core';
import { toUiProblem, UiProblem } from './problem';
import { Space, SpacesApi } from './spaces.api';

const STORAGE_KEY = 'almacen.espacio';

/** Mis espacios y cuál estoy viendo. Recuerda el último en este dispositivo. */
@Injectable({ providedIn: 'root' })
export class SpacesStore {
  private readonly api = inject(SpacesApi);

  readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  readonly problem = signal<UiProblem | null>(null);
  readonly spaces = signal<Space[]>([]);
  private readonly currentId = signal(readStored());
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
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Sin almacenamiento (modo privado): solo se pierde el recuerdo del último espacio.
    }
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

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
