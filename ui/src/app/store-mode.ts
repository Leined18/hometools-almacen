import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { inWalkingOrder } from './aisles';
import { ShoppingEntry } from './shopping.api';
import { StoreTrips } from './store-trips';
import { formatQuantity } from './units';

/** La lista para usarla de pie, con una mano y sin cobertura: letra grande y un toque en cualquier parte de la línea. */
@Component({
  selector: 'ht-store-mode',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog aria-labelledby="store-title" (close)="shown.set(false)">
      @if (shown()) {
        <header>
          <div>
            <h2 id="store-title">
              {{ pending().length ? 'Faltan ' + pending().length : '¡Todo!' }}
            </h2>
            @if (!online()) {
              <p role="status">Sin cobertura. Sigue marcando: no se pierde nada.</p>
            }
          </div>
          <button
            type="button"
            class="icon-button"
            aria-label="Salir del modo tienda"
            (click)="close()"
          >
            ✕
          </button>
        </header>
        <div class="bar" aria-hidden="true">
          <span [style.width.%]="(100 * cart().length) / (trip().length || 1)"></span>
        </div>
        <ul>
          @for (entry of pending(); track entry.id) {
            <li>
              <button type="button" class="line" aria-pressed="false" (click)="toggle(entry)">
                <span class="mark" aria-hidden="true"></span>
                <span class="name">
                  {{ entry.name }}
                  @if (entry.detail) {
                    <small>{{ entry.detail }}</small>
                  }
                </span>
                <span class="amount">{{ quantity(entry.quantity, entry.unit) }}</span>
              </button>
            </li>
          }
        </ul>
        @if (taken().length) {
          <h3>En el carro</h3>
          <ul>
            @for (entry of taken(); track entry.id) {
              <li>
                <button type="button" class="line done" aria-pressed="true" (click)="toggle(entry)">
                  <span class="mark" aria-hidden="true">✓</span>
                  <span class="name">{{ entry.name }}</span>
                </button>
              </li>
            }
          </ul>
        }
        <footer>
          <button
            type="button"
            class="button button-primary"
            [disabled]="!cart().length"
            (click)="finish()"
          >
            Terminar compra{{ cart().length ? ' (' + cart().length + ')' : '' }}
          </button>
        </footer>
      }
    </dialog>
  `,
  styleUrl: './store-mode.css',
  host: { '(window:online)': 'online.set(true)', '(window:offline)': 'online.set(false)' },
})
export class StoreMode {
  readonly spaceId = input.required<string>();
  readonly entries = input.required<ShoppingEntry[]>();
  /** Se ha dado por comprado lo del carro. */
  readonly finished = output<void>();

  private readonly trips = inject(StoreTrips);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly quantity = formatQuantity;
  protected readonly shown = signal(false);
  protected readonly online = signal(navigator.onLine);
  /** La lista de esta visita, en el orden en que se recorre la tienda. No salta mientras se compra. */
  protected readonly trip = signal<ShoppingEntry[]>([]);
  protected readonly cart = signal<string[]>([]);
  protected readonly pending = computed(() =>
    this.trip().filter(({ id }) => !this.cart().includes(id)),
  );
  /** Lo último, arriba: es lo que se puede haber marcado sin querer. */
  protected readonly taken = computed(() =>
    this.cart()
      .map((id) => this.trip().find((entry) => entry.id === id)!)
      .reverse(),
  );

  open(): void {
    const entries = this.entries();
    this.trip.set(inWalkingOrder(entries, this.trips.aisles(this.spaceId())));
    this.cart.set(
      this.trips.cart(this.spaceId()).filter((id) => entries.some((entry) => entry.id === id)),
    );
    this.shown.set(true);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected toggle({ id }: ShoppingEntry): void {
    const taken = this.cart().includes(id);
    this.cart.update((cart) => (taken ? cart.filter((other) => other !== id) : [...cart, id]));
    this.trips.keepCart(this.spaceId(), this.cart());
  }

  protected finish(): void {
    this.trips.finish(this.spaceId(), this.taken().reverse());
    this.close();
    this.finished.emit();
  }
}
