import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { ItemsApi, PhotoRef } from './items.api';

/** La foto de un objeto. Mientras no la haya, o si no se puede traer, se ve lo que lleve dentro. */
@Component({
  selector: 'ht-item-photo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (source(); as url) {
      <!-- La misma foto, borrosa, rellena lo que falte: se ve entera y sin bandas. -->
      <img class="backdrop" [src]="url" alt="" />
      <img class="photo" [src]="url" [alt]="alt()" />
    } @else {
      <ng-content />
    }
  `,
  styles: `
    :host {
      position: relative;
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      overflow: hidden;
      border-radius: inherit;
    }
    /* Fuera del flujo: su tamaño no puede estirar el hueco. */
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      animation: appear 0.4s ease-out;
    }
    .backdrop {
      object-fit: cover;
      filter: blur(32px);
      scale: 1.5;
    }
    @keyframes appear {
      from {
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      img {
        animation: none;
      }
    }
  `,
})
export class ItemPhoto {
  readonly photo = input.required<PhotoRef | null>();
  /** Vacío si el nombre ya está al lado. */
  readonly alt = input('');

  private readonly api = inject(ItemsApi);
  protected readonly source = signal<string | null>(null);

  constructor() {
    // Con sesión: una etiqueta <img> no puede enviarla, así que se descarga antes.
    effect((onCleanup) => {
      const id = this.photo()?.id;
      if (!id) return;
      let url: string | null = null;
      const download = this.api.photo(id).subscribe({
        next: (content) => {
          url = URL.createObjectURL(content);
          this.source.set(url);
        },
        error: () => undefined,
      });
      onCleanup(() => {
        download.unsubscribe();
        this.source.set(null);
        if (url) URL.revokeObjectURL(url);
      });
    });
  }
}
