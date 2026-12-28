import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { pictogramFor, tileTone } from './pictogram';

/** La figura de un objeto sin foto (decorativa): sale de su nombre, su categoría o su lugar, como su color. */
@Component({
  selector: 'ht-item-art',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[attr.data-art]': 'art()',
    '[attr.data-tone]': 'tone()',
  },
  template: '',
  styleUrl: './item-art.css',
})
export class ItemArt {
  readonly item = input.required<{
    name: string;
    category: string | null;
    location: string | null;
  }>();

  protected readonly art = computed(() => {
    const { name, category, location } = this.item();
    return pictogramFor(name, category, location);
  });
  protected readonly tone = computed(() => tileTone(this.item().category ?? this.item().name));
}
