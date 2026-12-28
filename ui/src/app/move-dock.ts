import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { Icon } from './icon';
import { Point } from './item-drag';
import { ItemArt } from './item-art';
import { ItemPhoto } from './item-photo';
import { Item, Where } from './items.api';
import { pictogramFor, sameText } from './pictogram';

/** Lo que hay que quedarse sobre un lugar para elegirlo al ir hacia una categoría; de paso no cuenta. */
const LINGER_MS = 260;

/**
 * Dónde soltar lo que se arrastra: un lugar, una categoría o las dos cosas, parándose en el lugar antes de seguir a la
 * categoría. Vale cualquier elemento de la página con `data-place` o `data-category`.
 */
@Component({
  selector: 'ht-move-dock',
  imports: [Icon, ItemArt, ItemPhoto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="dock" aria-hidden="true">
      <p>
        Suéltalo en <strong>{{ summary() }}</strong>
      </p>
      <div class="targets">
        @for (place of places(); track place) {
          <span
            class="target"
            [attr.data-place]="place"
            [class.over]="over()?.location === place"
            [class.chosen]="chosen() === place"
          >
            <ht-icon [name]="pictogram(place)" /> {{ place }}
          </span>
        }
      </div>
      <div class="targets categories">
        @for (category of categories(); track category) {
          <span
            class="target"
            [attr.data-category]="category"
            [class.over]="over()?.category === category"
          >
            <ht-icon [name]="pictogram(category)" /> {{ category }}
          </span>
        }
      </div>
    </section>
    <span class="ghost" aria-hidden="true" [style.left.px]="point().x" [style.top.px]="point().y">
      <span class="picture">
        <ht-item-photo [photo]="item().photo"><ht-item-art [item]="item()" /></ht-item-photo>
      </span>
      {{ item().name }}
    </span>
  `,
  styleUrl: './move-dock.css',
})
export class MoveDock {
  readonly item = input.required<Item>();
  readonly places = input.required<string[]>();
  readonly categories = input.required<string[]>();

  protected readonly pictogram = pictogramFor;
  protected readonly point = signal<Point>({ x: -999, y: -999 });
  /** Lo que hay ahora mismo debajo. */
  protected readonly over = signal<Partial<Where> | null>(null);
  /** El lugar en el que se ha parado. */
  protected readonly chosen = signal<string | null>(null);
  private lingering: ReturnType<typeof setTimeout> | undefined;

  /** Dónde quedaría si se soltara ahora; `null` si no cambia nada. */
  readonly target = computed<Where | null>(() => {
    const { location, category } = this.item();
    const over = this.over();
    if (!over) return null;
    const target = {
      location: over.location ?? this.chosen() ?? location,
      category: over.category ?? category,
    };
    return same(target.location, location) && same(target.category, category) ? null : target;
  });
  protected readonly summary = computed(() => {
    const { location, category } = this.item();
    const target = this.target() ?? { location: this.chosen() ?? location, category };
    return [target.location ?? 'un lugar', target.category ?? 'una categoría'].join(' · ');
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.lingering));
  }

  move(point: Point): void {
    this.point.set(point);
    const found = document
      .elementFromPoint(point.x, point.y)
      ?.closest<HTMLElement>('[data-place], [data-category]');
    const { place: location, category } = found?.dataset ?? {};
    const before = this.over();
    if (before?.location === location && before?.category === category) return;
    clearTimeout(this.lingering);
    this.over.set(location || category ? { location, category } : null);
    if (location) this.lingering = setTimeout(() => this.chosen.set(location), LINGER_MS);
  }
}

const same = (a: string | null, b: string | null) => sameText(a ?? '', b ?? '');
