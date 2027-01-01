import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ItemPhoto } from './item-photo';
import { PlacePicture } from './spaces.api';

/** Los dibujos entre los que se elige, en el orden en que se ofrecen. */
export const PLACE_PICTURES: readonly { id: PlacePicture; name: string }[] = [
  { id: 'BOX', name: 'Caja' },
  { id: 'SHELF', name: 'Estantería' },
  { id: 'FRIDGE', name: 'Nevera' },
  { id: 'SAFE', name: 'Caja fuerte' },
  { id: 'WARDROBE', name: 'Armario' },
  { id: 'DRAWER', name: 'Cajón' },
];

/** Cómo se ve un lugar: su foto o, si no tiene, su dibujo. Lo que lleve dentro asoma de la caja. */
@Component({
  selector: 'ht-place-art',
  imports: [ItemPhoto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[attr.data-picture]': 'picture()', '[class.empty]': 'empty()' },
  template: `
    @if (photoId(); as id) {
      <ht-item-photo class="photo" [photo]="{ id, fromCatalog: false }" />
    } @else {
      <span class="back"></span>
      @if (picture() === 'BOX' && !empty()) {
        <span class="inside"><ng-content /></span>
        <span class="front"></span>
      }
    }
  `,
  styleUrl: './place-art.css',
})
export class PlaceArt {
  readonly picture = input<PlacePicture>('BOX');
  readonly photoId = input<string | null>(null);
  /** Una caja vacía se ve cerrada. */
  readonly empty = input(false);
}
