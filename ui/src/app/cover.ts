import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SpaceKind } from './spaces.api';

/** La estantería de la portada (decorativa): la despensa de una casa o el almacén de una empresa. */
@Component({
  selector: 'ht-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `<div [class.business]="kind() === 'BUSINESS'"></div>
    <i></i>`,
  styles: `
    :host {
      display: block;
      overflow: hidden;
      background: #2a1640;
    }
    div,
    i {
      position: absolute;
      inset: 0;
    }
    /* Lo importante está a la derecha; la pared de la izquierda deja sitio al nombre. */
    div {
      background: url('../art/pantry.webp') 78% 42% / cover;
      animation: approach 28s ease-in-out infinite alternate;
    }
    .business {
      background-image: url('../art/stockroom.webp');
    }
    i {
      background: radial-gradient(60% 46% at 66% 0%, rgb(255 184 110 / 34%), transparent 74%);
      mix-blend-mode: screen;
      animation: lights 5s ease-in-out infinite alternate;
    }
    @keyframes approach {
      to {
        transform: scale(1.06);
      }
    }
    @keyframes lights {
      from {
        opacity: 0.45;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      div,
      i {
        animation: none;
      }
    }
  `,
})
export class Cover {
  readonly kind = input<SpaceKind>('HOME');
}
