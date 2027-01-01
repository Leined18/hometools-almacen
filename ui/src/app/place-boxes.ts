import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { Icon } from './icon';
import { ItemArt } from './item-art';
import { PlaceArt } from './place-art';
import { Box, countLabel } from './shelves';
import { Place } from './spaces.api';

/** Lo que tarda en abrirse; el mismo tiempo que la animación. */
const OPENING_MS = 340;

/** Los lugares del espacio: se toca uno, se abre y se entra en él. Aquí también se añaden, se cambian y se eliminan. */
@Component({
  selector: 'ht-place-boxes',
  imports: [CurrencyPipe, Icon, ItemArt, PlaceArt],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (box of boxes(); track box.name; let i = $index) {
        <li [style.--i]="i">
          <button
            type="button"
            class="open"
            [class.opening]="opening() === box"
            (click)="open(box)"
          >
            <ht-place-art
              class="box"
              [picture]="box.place?.picture ?? 'BOX'"
              [photoId]="box.place?.photoId ?? null"
              [empty]="box.items === 0"
            >
              <ht-item-art
                bare
                [item]="{ name: box.name ?? '', category: mainOf(box), location: null }"
              />
            </ht-place-art>
            <strong>{{ box.name ?? 'Sin colocar' }}</strong>
            <small>{{ box.items > 0 ? countLabel(box.items) : 'Vacío' }}</small>
            @if (box.share; as share) {
              <small class="money" [class.over]="share.disposable < 0">
                {{ share.percentage }} % ·
                @if (share.disposable < 0) {
                  te pasas {{ -share.disposable | currency: 'EUR' }}
                } @else {
                  quedan {{ share.disposable | currency: 'EUR' }}
                }
              </small>
            }
          </button>
          @if (editable() && box.place; as place) {
            <span class="tools">
              <button
                type="button"
                class="icon-button"
                title="Cambiar"
                [attr.aria-label]="'Cambiar el nombre o la imagen de ' + place.name"
                (click)="edited.emit(place)"
              >
                <ht-icon name="pencil" />
              </button>
              <button
                type="button"
                class="icon-button icon-danger"
                title="Eliminar"
                [attr.aria-label]="'Eliminar el lugar ' + place.name"
                (click)="removed.emit(box)"
              >
                <ht-icon name="trash" />
              </button>
            </span>
          }
        </li>
      }
      <li [style.--i]="boxes().length">
        <button type="button" class="open add" (click)="added.emit()">
          <span class="plus"><ht-icon name="plus" /></span>
          <strong>Añadir lugar</strong>
        </button>
      </li>
    </ul>
  `,
  styleUrl: './place-boxes.css',
})
export class PlaceBoxes {
  readonly boxes = input.required<Box[]>();
  /** Quien es dueño del espacio cambia y elimina lugares. Añadirlos puede cualquiera. */
  readonly editable = input(false);
  readonly opened = output<Box>();
  readonly added = output<void>();
  readonly edited = output<Place>();
  readonly removed = output<Box>();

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
