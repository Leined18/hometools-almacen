import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Trazos sobre una rejilla de 24 × 24, todos con el mismo grosor. */
const PATHS = {
  barcode: 'M4 6v12M7.5 6v12M11 6v12M13.5 6v12M17 6v12M20 6v12',
  basket: 'M4 10h16l-1.6 9H5.6L4 10ZM8 10l3-6M16 10l-3-6M10 13.5v2.5M14 13.5v2.5',
  bath: 'M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-2ZM7 12V6.5a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2',
  bed: 'M3 19V6M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5M7 12.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6l1-7Z',
  box: 'M4 8l8-4 8 4v8l-8 4-8-4V8ZM4 8l8 4 8-4M12 12v8',
  building: 'M4 20V9l5 3V9l5 3V5h6v15H4ZM3 20h18M8 16h.01M12 16h.01M16 16h.01',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7.5V12l3 2',
  crate: 'M4 8h16l-1.5 11h-13L4 8ZM4 8l2-4h12l2 4M9 13h6',
  cup: 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8ZM16 9.5h1.5a2.5 2.5 0 0 1 0 5H16M8.5 5V3.5M12.5 5V3.5',
  drop: 'M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5ZM9.5 14.5a2.5 2.5 0 0 0 2.5 2.5',
  folder: 'M5 4h5v16H5V4ZM10 4h5v16h-5V4ZM15.5 5.2l3-.7 2 14.8-3 .7M7.5 8v3M12.5 8v3',
  food: 'M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17 21v-7M17 14h-3V8c0-3 1.5-5 3-5v11Z',
  gift: 'M4 9h16v4H4V9ZM5.5 13v7h13v-7M12 9v11M12 9c-4 0-5.5-1.5-5.5-3S9.5 3.5 12 9ZM12 9c4 0 5.5-1.5 5.5-3S14.5 3.5 12 9Z',
  helmet: 'M3 17h18M5 17v-2a7 7 0 0 1 14 0v2M10 12V7.6M14 12V7.6',
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6',
  people:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6M18 14a6.5 6.5 0 0 1 3.5 6',
  parcel: 'M4 7h16v13H4V7ZM4 7l2-3h12l2 3M12 4v7M7 16h4',
  pencil: 'M4 20l1-4L16 5l3 3L8 19l-4 1ZM14 7l3 3',
  pin: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11ZM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z',
  plus: 'M12 5v14M5 12h14',
  pot: 'M5 9h14v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9ZM2.5 12H5M19 12h2.5M4 9h16M9 5.5V4M12 5.5V3M15 5.5V4',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9.5 8h5M9.5 12h5',
  shirt: 'M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0Z',
  sofa: 'M6 11V8a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3M3 12.5a2 2 0 0 1 4 0V14h10v-1.5a2 2 0 0 1 4 0V18H3v-5.5ZM6 18v2M18 18v2M12 5v9',
  spaces: 'M4 4h7v7H4V4ZM13 4h7v7h-7V4ZM4 13h7v7H4v-7ZM16.5 13.5v6M13.5 16.5h6',
  tool: 'M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5L15 12l-3-3 2.5-2.5Z',
  trash: 'M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5',
  wallet: 'M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3M4 7.5V18a2 2 0 0 0 2 2h14V8H6.5M16.5 14h.01',
} as const;

export type IconName = keyof typeof PATHS;

/** Si hay un dibujo con ese nombre. */
export const isIcon = (name: string): name is IconName => Object.hasOwn(PATHS, name);

/** Icono decorativo: lo que significa lo dice siempre el texto de al lado o el `aria-label` del botón. */
@Component({
  selector: 'ht-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 24 24">
      <path [attr.d]="path()" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-grid;
      flex: none;
      width: 1.25em;
      height: 1.25em;
    }
    svg {
      width: 100%;
      height: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly path = computed(() => PATHS[this.name()]);
}
