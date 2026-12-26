import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { forkJoin } from 'rxjs';
import { ItemsApi } from './items.api';
import { toUiProblem } from './problem';
import { Space, SpacesApi } from './spaces.api';
import { SpacesStore } from './spaces.store';

/** Eliminar un espacio: dice qué se pierde y pide escribir su nombre, porque no se puede deshacer. */
@Component({
  selector: 'ht-space-delete',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form (submit)="remove($event)" novalidate>
      <p>
        Se borrará todo lo que contiene: objetos, lista de compras, histórico, presupuesto y tiques.
        <strong>No se puede deshacer.</strong>
      </p>
      @if (losses(); as text) {
        <p class="alert alert-warning">{{ text }}</p>
      }
      <label class="field">
        <span>Para confirmar, escribe «{{ space().name }}»</span>
        <input
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          (input)="typed.set($any($event.target).value)"
        />
      </label>
      @if (error(); as message) {
        <p class="alert alert-error" role="alert">{{ message }}</p>
      }
      <footer class="dialog-actions">
        <button type="button" class="button button-ghost" (click)="cancelled.emit()">
          Cancelar
        </button>
        <button type="submit" class="button button-danger" [disabled]="!confirmed() || busy()">
          {{ busy() ? 'Eliminando…' : 'Eliminar espacio' }}
        </button>
      </footer>
    </form>
  `,
})
export class SpaceDelete implements OnInit {
  readonly space = input.required<Space>();
  readonly deleted = output<void>();
  readonly cancelled = output<void>();

  private readonly api = inject(SpacesApi);
  private readonly items = inject(ItemsApi);
  private readonly store = inject(SpacesStore);

  protected readonly typed = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Cuánto hay dentro y a quién afecta. Si no se puede saber, basta con el aviso general. */
  protected readonly losses = signal<string | null>(null);
  protected readonly confirmed = computed(() => plain(this.typed()) === plain(this.space().name));

  ngOnInit(): void {
    const id = this.space().id;
    forkJoin([this.items.count(id), this.api.members(id)]).subscribe({
      next: ([items, members]) => this.losses.set(describeLosses(items, members.length - 1)),
      error: () => this.losses.set(null),
    });
  }

  protected remove(event: Event): void {
    event.preventDefault();
    if (!this.confirmed() || this.busy()) {
      return;
    }
    const id = this.space().id;
    this.busy.set(true);
    this.error.set(null);
    this.api.delete(id).subscribe({
      next: () => {
        this.store.remove(id);
        this.deleted.emit();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(toUiProblem(err).message);
      },
    });
  }
}

/** Mayúsculas y espacios de más no importan: se trata de leer el nombre, no de acertar. */
function plain(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
}

export function describeLosses(items: number, others: number): string | null {
  const parts = [
    items > 0 && `Contiene ${items} ${items === 1 ? 'objeto' : 'objetos'}.`,
    others > 0 &&
      (others === 1
        ? 'Otra persona también dejará de verlo.'
        : `Otras ${others} personas también dejarán de verlo.`),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : null;
}
