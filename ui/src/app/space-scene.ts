import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toneOf } from './pictogram';
import { Space } from './spaces.api';

const SKIES = 5;
let nextId = 0;

/**
 * El dibujo de un espacio al anochecer: una casa o un taller con las luces encendidas. El cielo sale del
 * identificador, así cada espacio se reconoce de un vistazo y es igual para todas sus personas.
 */
@Component({
  selector: 'ht-space-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[attr.data-sky]': 'sky()' },
  template: `
    <!-- Lo importante está a la derecha: al recortarse, se ve siempre. -->
    <svg viewBox="0 0 1200 280" preserveAspectRatio="xMaxYMax slice">
      <defs>
        <linearGradient [attr.id]="id + 'sky'" x1="0" y1="0" x2="0" y2="1">
          <stop class="sky-top" offset="0" />
          <stop class="sky-middle" offset="0.5" />
          <stop class="sky-low" offset="0.88" />
        </linearGradient>
        <radialGradient [attr.id]="id + 'glow'">
          <stop offset="0" stop-color="#ffe3a6" stop-opacity="0.75" />
          <stop offset="1" stop-color="#ffe3a6" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="280" [attr.fill]="'url(#' + id + 'sky)'" />
      <g fill="#fff6e4">
        <circle cx="96" cy="46" r="1.6" />
        <circle cx="248" cy="82" r="1.2" />
        <circle cx="402" cy="34" r="1.8" />
        <circle cx="560" cy="70" r="1.2" />
        <circle cx="706" cy="30" r="1.7" />
        <circle cx="842" cy="58" r="1.2" />
        <circle cx="968" cy="26" r="1.8" />
        <circle cx="1142" cy="96" r="1.3" />
      </g>
      <path d="M1100 36a27 27 0 1 0 25 37 23 23 0 0 1-25-37Z" fill="#fff0cf" />

      <path
        class="far"
        d="M0 196C130 150 236 170 352 188S560 142 690 168s220 26 320-6 130-14 190 0v118H0Z"
      />
      <path class="middle" d="M0 232c150-44 286-22 420-8s240-34 390-26 250 24 390-10v92H0Z" />
      <path class="ground" d="M0 258c220-22 420-8 620-12s380-22 580-2v36H0Z" />

      @if (kind() === 'HOME') {
        <circle cx="944" cy="196" r="128" [attr.fill]="'url(#' + id + 'glow)'" />
        <!-- Árboles -->
        <path class="tree" d="M800 246v-28M1110 246v-34" />
        <path
          class="leaves"
          d="M800 150c20 0 32 18 30 40 8 18-8 36-30 36s-38-18-30-36c-2-22 10-40 30-40ZM1110 132c24 0 38 22 36 48 8 22-10 42-36 42s-44-20-36-42c-2-26 12-48 36-48Z"
        />
        <path
          class="leaves-light"
          d="M800 150c-20 0-32 18-30 40-6 14 2 28 16 34-6-24-4-52 14-74ZM1110 132c-24 0-38 22-36 48-7 17 2 34 20 40-8-30-6-62 16-88Z"
        />
        <!-- Casa -->
        <path fill="#8e4a55" d="M1006 118v-36h20v52Z" />
        <path class="smoke" d="M1016 74c-8-10 10-16 2-28s8-16 4-26" />
        <path fill="#f3d6bd" d="M870 160h118v88H870Z" />
        <path fill="#d3a596" d="M988 160h56v88h-56Z" />
        <path fill="#c5636a" d="M852 166l50-60h92l-16 60Z" />
        <path fill="#9c4a5a" d="M994 106l66 60h-82Z" />
        <path fill="#e58a80" d="M852 166l50-60h12l-50 60Z" />
        <path fill="#7a3b4a" d="M916 200h28v48h-28Z" />
        <circle cx="938" cy="226" r="2" fill="#ffe3a6" />
        <g fill="#ffdf8e">
          <path d="M882 184h24v26h-24ZM954 184h24v26h-24ZM1004 184h24v26h-24Z" />
        </g>
        <path
          class="frame"
          d="M894 184v26M882 197h24M966 184v26M954 197h24M1016 184v26M1004 197h24"
        />
        <path fill="#ffe3a6" opacity="0.28" d="M916 248h28l22 32h-74Z" />
        <!-- Seto -->
        <path
          class="leaves"
          d="M1046 250c0-14 12-20 22-16 8-10 24-8 28 4 12-2 18 6 16 14ZM822 250c0-10 10-16 18-12 6-6 18-4 20 6 6 0 8 4 8 6Z"
        />
      } @else {
        <circle cx="960" cy="200" r="140" [attr.fill]="'url(#' + id + 'glow)'" />
        <path class="tree" d="M1138 246v-32" />
        <path
          class="leaves"
          d="M1138 144c22 0 34 20 32 44 8 20-10 38-32 38s-40-18-32-38c-2-24 10-44 32-44Z"
        />
        <!-- Taller -->
        <path fill="#9c4a5a" d="M824 136l52-34v34l52-34v34l52-34v34l52-34v34h30v14H824Z" />
        <path
          fill="#c5636a"
          d="M824 136l52-34v34ZM876 136l52-34v34ZM928 136l52-34v34ZM980 136l52-34v34Z"
        />
        <path fill="#f3d6bd" d="M824 150h176v98H824Z" />
        <path fill="#d3a596" d="M1000 150h62v98h-62Z" />
        <path fill="#6d4a63" d="M842 178h78v70h-78Z" />
        <path fill="#ffdf8e" d="M842 222h78v26h-78Z" />
        <path class="shutter" d="M842 187h78M842 196h78M842 205h78M842 214h78" />
        <path fill="#ffdf8e" d="M938 184h46v30h-46ZM1014 184h34v30h-34Z" />
        <path class="frame" d="M961 184v30M938 199h46M1031 184v30M1014 199h34" />
        <path fill="#f6efe2" d="M932 166h58l6 16h-70Z" />
        <path fill="#e07a6e" d="M932 166h12l-4 16h-14ZM955 166h12v16h-14ZM978 166h12l6 16h-14Z" />
        <path fill="#ffe3a6" opacity="0.28" d="M842 248h78l26 32H820Z" />
        <!-- Cajas -->
        <path fill="#d99a5f" d="M1072 220h30v28h-30ZM1078 194h26v26h-26Z" />
        <path fill="#b2713f" d="M1102 220h12v28h-12ZM1104 194h10v26h-10Z" />
        <path fill="#f6dcae" d="M1084 220h6v9h-6ZM1088 194h6v8h-6Z" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
      overflow: hidden;
      --top: #26184a;
      --middle: #7a3d78;
      --low: #f79c7c;
      --far: #6d3a74;
      --near: #47285c;
      --ground: #2b1a40;
    }
    :host([data-sky='1']) {
      --top: #10234a;
      --middle: #2f6688;
      --low: #ffc291;
      --far: #2f5c7d;
      --near: #1d4060;
      --ground: #122a44;
    }
    :host([data-sky='2']) {
      --top: #122e33;
      --middle: #3a7564;
      --low: #ffd596;
      --far: #336a59;
      --near: #1f4a42;
      --ground: #12302d;
    }
    :host([data-sky='3']) {
      --top: #3a1238;
      --middle: #a03e63;
      --low: #ffb487;
      --far: #87385f;
      --near: #58264c;
      --ground: #361836;
    }
    :host([data-sky='4']) {
      --top: #191b50;
      --middle: #5653a8;
      --low: #f9b4c6;
      --far: #4b4892;
      --near: #322f6b;
      --ground: #1f1d47;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .sky-top {
      stop-color: var(--top);
    }
    .sky-middle {
      stop-color: var(--middle);
    }
    .sky-low {
      stop-color: var(--low);
    }
    .far {
      fill: var(--far);
    }
    .middle {
      fill: var(--near);
    }
    .ground {
      fill: var(--ground);
    }
    .leaves {
      fill: color-mix(in srgb, var(--ground) 70%, #2f7a62);
    }
    .leaves-light {
      fill: color-mix(in srgb, var(--near) 60%, #58a17f);
    }
    .tree,
    .smoke,
    .frame,
    .shutter {
      fill: none;
      stroke-linecap: round;
    }
    .tree {
      stroke: var(--ground);
      stroke-width: 7;
    }
    .smoke {
      stroke: #fff6e4;
      stroke-width: 5;
      opacity: 0.35;
    }
    .frame {
      stroke: #a9685a;
      stroke-width: 2.5;
    }
    .shutter {
      stroke: #8f6a84;
      stroke-width: 2;
    }
  `,
})
export class SpaceScene {
  readonly space = input.required<Pick<Space, 'id' | 'kind'>>();

  protected readonly id = `scene-${nextId++}-`;
  protected readonly kind = computed(() => this.space().kind);
  protected readonly sky = computed(() => toneOf(this.space().id, SKIES));
}
