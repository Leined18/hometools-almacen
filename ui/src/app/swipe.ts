import { DestroyRef, Directive, ElementRef, inject, input, output } from '@angular/core';

/** Lo que hay que mover el dedo para saber si se pasa de página o se baja por la lista. */
const DECIDE_PX = 10;
/** Lo que hay que arrastrar la página para pasarla. */
const TURN_PX = 70;

/** Pasa de página con el dedo: a la izquierda, la siguiente. La página sigue al dedo mientras se arrastra. */
@Directive({
  selector: '[htSwipe]',
  host: { '(pointerdown)': 'press($event)', style: 'touch-action: pan-y pinch-zoom' },
})
export class Swipe {
  /** Si hay página antes y después: hacia donde no la hay, se resiste. */
  readonly before = input(true);
  readonly after = input(true);
  /** 1: la siguiente; -1: la anterior. */
  readonly turned = output<1 | -1>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private listening: AbortController | null = null;
  private justSwiped = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.listening?.abort());
    // Al soltar encima de un botón no se pulsa.
    this.host.addEventListener(
      'click',
      (click) => {
        if (this.justSwiped) {
          this.justSwiped = false;
          click.preventDefault();
          click.stopImmediatePropagation();
        }
      },
      { capture: true },
    );
  }

  protected press(down: PointerEvent): void {
    this.justSwiped = false;
    const from = down.target as HTMLElement;
    // Con ratón están las pestañas; y lo que ya se desliza solo sigue haciéndolo.
    if (down.pointerType === 'mouse' || !down.isPrimary || this.listening) return;
    if (from.closest('input, select, textarea, [data-scrolls]')) return;
    const listening = (this.listening = new AbortController());
    let swiping = false;
    let dx = 0;
    const on = (
      type: 'pointermove' | 'pointerup' | 'pointercancel',
      run: (e: PointerEvent) => void,
    ) =>
      window.addEventListener(type, (e) => e.pointerId === down.pointerId && run(e), {
        signal: listening.signal,
      });
    on('pointermove', (move) => {
      dx = move.clientX - down.clientX;
      const dy = move.clientY - down.clientY;
      if (!swiping) {
        if (Math.abs(dy) > DECIDE_PX) this.finish();
        else if (Math.abs(dx) > DECIDE_PX) swiping = true;
        return;
      }
      const free = dx < 0 ? this.after() : this.before();
      this.host.style.translate = `${free ? dx : dx / 5}px`;
    });
    on('pointerup', () => {
      this.finish();
      this.justSwiped = swiping;
      const free = dx < 0 ? this.after() : this.before();
      if (swiping && free && Math.abs(dx) > TURN_PX) this.turned.emit(dx < 0 ? 1 : -1);
    });
    on('pointercancel', () => this.finish());
  }

  private finish(): void {
    this.listening?.abort();
    this.listening = null;
    this.host.style.translate = '';
  }
}
