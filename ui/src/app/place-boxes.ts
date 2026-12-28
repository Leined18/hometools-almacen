import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { ItemArt } from './item-art';
import { Box, countLabel } from './shelves';

/** Lo que tarda en abrirse; el mismo tiempo que la animación. */
const OPENING_MS = 340;

/** Los lugares del espacio como cajas: se toca una, se abre y se entra en ella. */
@Component({
  selector: 'ht-place-boxes',
  imports: [ItemArt],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (box of boxes(); track box.name; let i = $index) {
        <li [style.--i]="i">
          <button type="button" [class.opening]="opening() === box" (click)="open(box)">
            <span class="box" [class.empty]="box.items === 0" aria-hidden="true">
              @if (box.items > 0) {
                <span class="back"></span>
                <ht-item-art
                  class="inside"
                  bare
                  [item]="{ name: box.name ?? '', category: mainOf(box), location: null }"
                />
                <span class="front"></span>
              }
            </span>
            <strong>{{ box.name ?? 'Sin colocar' }}</strong>
            <small>{{ box.items > 0 ? countLabel(box.items) : 'Vacía' }}</small>
          </button>
        </li>
      }
    </ul>
  `,
  styleUrl: './place-boxes.css',
})
export class PlaceBoxes {
  readonly boxes = input.required<Box[]>();
  readonly opened = output<Box>();

  protected readonly countLabel = countLabel;
  protected readonly opening = signal<Box | null>(null);

  /** De lo que más hay: su figura asoma si el nombre del lugar no dice nada. */
  protected mainOf(box: Box): string | null {
    return [...box.sections].sort((a, b) => b.items - a.items)[0]?.name ?? null;
  }

  protected open(box: Box): void {
    if (this.opening()) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.opened.emit(box);
      return;
    }
    this.opening.set(box);
    setTimeout(() => {
      this.opening.set(null);
      this.opened.emit(box);
    }, OPENING_MS);
  }
}
