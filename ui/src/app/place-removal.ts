import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toUiProblem } from './problem';
import { Box, countLabel } from './shelves';
import { Place, SpacesApi } from './spaces.api';

/** Antes de eliminar un lugar: qué pasa con lo que hay dentro. */
@Component({
  selector: 'ht-place-removal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (box().items > 0) {
      <p>No se pierde nada: lo que hay dentro ({{ countLabel(box().items) }}) pasa a</p>
      <label class="field">
        <span class="ht-visually-hidden">Dónde pasa lo que hay dentro</span>
        <select #target (change)="moveTo.set(target.value)">
          <option value="">Sin colocar</option>
          @for (other of others(); track other.id) {
            <option [value]="other.id">{{ other.name }}</option>
          }
        </select>
      </label>
    } @else {
      <p>Está vacío. También se quitan sus fotos y su parte del presupuesto.</p>
    }
    @if (problem(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
    }
    <footer class="dialog-actions">
      <button type="button" class="button button-ghost" (click)="cancelled.emit()">Cancelar</button>
      <button type="button" class="button button-danger" [disabled]="busy()" (click)="remove()">
        Eliminar
      </button>
    </footer>
  `,
})
export class PlaceRemoval {
  readonly spaceId = input.required<string>();
  readonly box = input.required<Box>();
  readonly places = input.required<Place[]>();
  readonly removed = output<void>();
  readonly cancelled = output<void>();

  private readonly api = inject(SpacesApi);
  protected readonly countLabel = countLabel;
  protected readonly others = computed(() =>
    this.places().filter((place) => place.id !== this.box().place?.id),
  );
  protected readonly moveTo = signal('');
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected remove(): void {
    this.busy.set(true);
    this.problem.set(null);
    this.api.deletePlace(this.spaceId(), this.box().place!.id, this.moveTo() || null).subscribe({
      next: () => this.removed.emit(),
      error: (err) => {
        this.busy.set(false);
        this.problem.set(toUiProblem(err).message);
      },
    });
  }
}
