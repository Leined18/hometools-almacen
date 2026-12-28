import { DestroyRef, Directive, ElementRef, inject, output } from '@angular/core';

/** Lo que se mueve el ratón antes de empezar: menos es un clic. */
const MOUSE_PX = 6;
/** El dedo mantiene pulsado; si se mueve antes, está desplazando la página. */
const HOLD_MS = 320;
const FINGER_PX = 10;

export interface Point {
  x: number;
  y: number;
}

/** Arrastrar con el ratón o, manteniendo pulsado, con el dedo. Solo dice por dónde va: qué hay debajo lo mira quien la usa. */
@Directive({
  selector: '[htItemDrag]',
  host: {
    '(pointerdown)': 'press($event)',
    '(dragstart)': '$event.preventDefault()',
    '(contextmenu)': 'held($event)',
  },
})
export class ItemDrag {
  readonly dragMoved = output<Point>();
  /** `null`: se ha dejado de arrastrar sin soltar nada. */
  readonly dragEnded = output<Point | null>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private listening: AbortController | null = null;
  private dragging = false;
  private justDragged = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
    // Antes que nadie, para poder quitarle el clic a quien lo espera.
    this.host.addEventListener('click', (click) => this.afterDrag(click), { capture: true });
  }

  protected press(down: PointerEvent): void {
    this.justDragged = false;
    if (down.button !== 0 || !down.isPrimary || this.listening) return;
    const listening = (this.listening = new AbortController());
    const { signal } = listening;
    const touch = down.pointerType !== 'mouse';
    const hold = touch ? setTimeout(() => this.start(down), HOLD_MS) : undefined;
    signal.addEventListener('abort', () => clearTimeout(hold));

    const on = <K extends keyof WindowEventMap>(
      type: K,
      listener: (event: WindowEventMap[K]) => void,
      passive = true,
    ) => window.addEventListener(type, listener, { signal, passive });
    on('pointermove', (move) => {
      if (move.pointerId !== down.pointerId) return;
      if (!this.dragging) {
        const moved = Math.hypot(move.clientX - down.clientX, move.clientY - down.clientY);
        if (touch) {
          if (moved > FINGER_PX) this.stop();
          return;
        }
        if (moved < MOUSE_PX) return;
      }
      this.start(move);
    });
    on('pointerup', (up) => {
      if (up.pointerId === down.pointerId) this.end({ x: up.clientX, y: up.clientY });
    });
    on('pointercancel', () => this.end(null));
    on('keydown', (key) => {
      if (key.key === 'Escape') this.end(null);
    });
    // Con el objeto en el dedo, la página no se desplaza.
    on('touchmove', (move) => this.dragging && move.preventDefault(), false);
  }

  private start({ clientX, clientY }: PointerEvent): void {
    if (!this.dragging) navigator.vibrate?.(12);
    this.dragging = true;
    this.host.classList.add('dragged');
    this.dragMoved.emit({ x: clientX, y: clientY });
  }

  private end(point: Point | null): void {
    const dragged = this.dragging;
    this.stop();
    if (dragged) {
      this.justDragged = true;
      this.dragEnded.emit(point);
    }
  }

  private stop(): void {
    this.listening?.abort();
    this.listening = null;
    this.dragging = false;
    this.host.classList.remove('dragged');
  }

  /** Soltar no es tocar: no abre la ficha. */
  private afterDrag(click: Event): void {
    if (this.justDragged) {
      this.justDragged = false;
      click.preventDefault();
      click.stopImmediatePropagation();
    }
  }

  /** El menú del móvil sale justo al mantener pulsado. */
  protected held(event: Event): void {
    if (this.listening) event.preventDefault();
  }
}
