import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, debounceTime, EMPTY, Observable, switchMap } from 'rxjs';
import { Icon } from './icon';
import { PageOf } from './items.api';
import { pictogramFor, tileTone } from './pictogram';
import { toUiProblem, UiProblem } from './problem';
import { ReceiptDialog } from './receipt-dialog';
import { ReceiptScan } from './receipt-scan';
import { Purchase, ShoppingApi } from './shopping.api';
import { Space } from './spaces.api';
import { formatQuantity, parsePrice, PRICE_PATTERN, toPrice } from './units';

/** Histórico de compras: qué se compró, cuándo y por cuánto. */
@Component({
  selector: 'ht-purchases',
  imports: [CurrencyPipe, DatePipe, Icon, ReceiptDialog, ReceiptScan],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="top">
      <button type="button" class="button button-primary" (click)="scanning.set(true)">
        <ht-icon name="barcode" /> Escanear
      </button>
      @if (cleared()) {
        <button type="button" class="button button-ghost" (click)="show(false)">
          ← Volver a lo comprado
        </button>
      } @else if (page()?.totalItems) {
        <button type="button" class="button button-ghost" [disabled]="busy()" (click)="clearAll()">
          Limpiar la lista
        </button>
      }
    </p>
    @if (cleared()) {
      <h3>Eliminados</h3>
      <p class="field-hint">
        Ya no estorban, pero siguen contando en el presupuesto de su mes. Puedes recuperarlos.
      </p>
    }
    @if (clearProblem(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
    }
    @if (problem(); as p) {
      <div class="placeholder" role="alert">
        <p>{{ p.message }}</p>
        <button type="button" class="button button-primary" (click)="reload()">Reintentar</button>
      </div>
    } @else if (page(); as p) {
      @if (p.items.length === 0) {
        <div class="placeholder">
          <span class="tile tile-lg"><ht-icon name="receipt" /></span>
          <p>
            @if (cleared()) {
              No hay nada eliminado.
            } @else {
              Aún no hay compras. Aparecerán aquí al marcar algo de la lista como comprado o al
              escanear un tique o un producto.
            }
          </p>
        </div>
      } @else {
        <ul class="list">
          @for (purchase of p.items; track purchase.id) {
            <li>
              <span class="tile tile-sm" [attr.data-tone]="tone(purchase.name)">
                <ht-icon [name]="pictogram(purchase.name, purchase.location)" />
              </span>
              <time [attr.datetime]="purchase.purchasedAt">
                {{ purchase.purchasedAt | date: 'd/M/y' }}
              </time>
              <span class="what">
                <strong>{{ purchase.name }}</strong>
                <small>
                  @if (purchase.service) {
                    Servicio
                  } @else {
                    {{ quantity(purchase.quantity, purchase.unit) }}
                    · {{ purchase.location ?? 'Sin colocar' }}
                  }
                  @if (purchase.merchant) {
                    · en {{ purchase.merchant }}
                  }
                </small>
                @if (!purchase.counted) {
                  <span class="chip">Solo referencia</span>
                }
              </span>
              @if (editing() === purchase.id) {
                <form class="inline-form" (submit)="correct($event, purchase, total.value)">
                  <input
                    #total
                    class="total"
                    inputmode="decimal"
                    autocomplete="off"
                    placeholder="12,50"
                    [value]="price(purchase.total)"
                    [attr.aria-label]="'Total pagado por ' + purchase.name + ', en euros'"
                  />
                  <button type="submit" class="button button-primary button-sm">Guardar</button>
                  <button
                    type="button"
                    class="button button-ghost button-sm"
                    (click)="editing.set(null)"
                  >
                    Cancelar
                  </button>
                  @if (editError(); as message) {
                    <small class="field-error" role="alert">{{ message }}</small>
                  }
                </form>
              } @else {
                <button
                  type="button"
                  class="price"
                  [attr.aria-label]="'Corregir lo pagado por ' + purchase.name"
                  (click)="startCorrection(purchase)"
                >
                  @if (purchase.total !== null) {
                    {{ purchase.total | currency: 'EUR' }}
                  } @else {
                    Poner precio
                  }
                </button>
                <button
                  type="button"
                  class="button button-ghost button-sm"
                  [attr.aria-label]="
                    (purchase.receiptId ? 'Ver' : 'Añadir') + ' el tique de ' + purchase.name
                  "
                  (click)="openReceipt(purchase)"
                >
                  {{ purchase.receiptId ? 'Ver tique' : 'Añadir tique' }}
                </button>
                @if (cleared()) {
                  <button
                    type="button"
                    class="button button-ghost button-sm"
                    [attr.aria-label]="'Recuperar ' + purchase.name"
                    (click)="clear(purchase, false)"
                  >
                    Recuperar
                  </button>
                } @else {
                  <button
                    type="button"
                    class="icon-button icon-danger"
                    title="Quitar de la lista"
                    [attr.aria-label]="'Quitar ' + purchase.name + ' de la lista'"
                    (click)="clear(purchase, true)"
                  >
                    <ht-icon name="trash" />
                  </button>
                }
              }
            </li>
          }
        </ul>
        @if (p.totalPages > 1) {
          <nav class="pager" aria-label="Paginación">
            <button
              type="button"
              class="button button-ghost"
              [disabled]="p.page === 0"
              (click)="pageIndex.set(p.page - 1)"
            >
              ← Más recientes
            </button>
            <span>Página {{ p.page + 1 }} de {{ p.totalPages }}</span>
            <button
              type="button"
              class="button button-ghost"
              [disabled]="p.page + 1 >= p.totalPages"
              (click)="pageIndex.set(p.page + 1)"
            >
              Anteriores →
            </button>
          </nav>
        }
      }
    } @else {
      <div class="placeholder" role="status">
        <span class="spinner" aria-hidden="true"></span>
        Abriendo el histórico…
      </div>
    }
    @if (!cleared() && page()) {
      <p class="cleared">
        <button type="button" class="link" (click)="show(true)">Eliminados</button>
      </p>
    }
    <p class="ht-visually-hidden" role="status">{{ announcement() }}</p>
    @if (scanning()) {
      <!-- Se descarga al abrirlo: la app arranca antes. -->
      @defer (on immediate) {
        <ht-receipt-scan
          [spaceId]="space().id"
          [kind]="space().kind"
          (saved)="reload()"
          (closed)="scanning.set(false)"
        />
      } @error {
        <p class="alert alert-error" role="alert">No se pudo abrir el lector. Recarga la página.</p>
      }
    }
    <ht-receipt-dialog [spaceId]="space().id" (changed)="receiptChanged($event)" />
  `,
  styles: `
    .top {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin: 0 0 16px;
    }
    .cleared {
      margin: 12px 0 0;
      text-align: right;
      font-size: 0.9rem;
    }
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      border: 1px solid var(--ht-color-border);
      border-radius: 20px;
      background: var(--ht-color-surface);
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 16px;
      min-height: 60px;
      padding: 10px 16px;
    }
    li + li {
      border-top: 1px solid var(--ht-color-border);
    }
    time,
    small {
      color: var(--ht-color-text-muted);
      font-size: 0.9rem;
    }
    time {
      flex: none;
      min-width: 9ch;
    }
    .what {
      flex: 1 1 150px;
      min-width: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 2px 12px;
      overflow-wrap: anywhere;
    }
    .price {
      margin-left: auto;
      min-height: 44px;
      padding: 0 4px;
      border: 0;
      background: none;
      color: inherit;
      text-decoration: underline;
      text-decoration-color: var(--ht-color-text-muted);
      text-underline-offset: 4px;
      cursor: pointer;
    }
    .total {
      flex: none;
      width: 6.5em;
    }
    time,
    .price {
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Purchases {
  readonly space = input.required<Space>();

  private readonly api = inject(ShoppingApi);
  private readonly spaceId = computed(() => this.space().id);
  private readonly receipts = viewChild.required(ReceiptDialog);
  private readonly refresh = signal(0);
  protected readonly pageIndex = signal(0);
  protected readonly quantity = formatQuantity;
  protected readonly pictogram = pictogramFor;
  protected readonly tone = tileTone;
  protected readonly price = toPrice;
  /** Se ve lo eliminado, en vez de lo comprado. */
  protected readonly cleared = signal(false);
  protected readonly busy = signal(false);
  protected readonly clearProblem = signal<string | null>(null);
  protected readonly scanning = signal(false);
  protected readonly announcement = signal('');
  protected readonly editing = signal<string | null>(null);
  protected readonly editError = signal<string | null>(null);
  protected readonly page = signal<PageOf<Purchase> | null>(null);
  protected readonly problem = signal<UiProblem | null>(null);

  constructor() {
    combineLatest([
      toObservable(this.spaceId),
      toObservable(this.pageIndex),
      toObservable(this.cleared),
      toObservable(this.refresh),
    ])
      .pipe(
        // «Eliminados» cambia a la vez de página: basta con una petición.
        debounceTime(0),
        switchMap(([id, page, cleared]) =>
          this.api.history(id, page, cleared).pipe(
            catchError((err) => {
              this.problem.set(toUiProblem(err));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        this.problem.set(null);
        this.page.set(page);
      });
  }

  protected show(cleared: boolean): void {
    this.page.set(null);
    this.pageIndex.set(0);
    this.cleared.set(cleared);
  }

  protected clearAll(): void {
    this.runClear(this.api.clearAll(this.spaceId(), true), 'Lista limpia. Está todo en Eliminados');
  }

  protected clear(purchase: Purchase, cleared: boolean): void {
    const message = `${purchase.name}: ${cleared ? 'en Eliminados' : 'recuperado'}`;
    this.runClear(this.api.clear(purchase, cleared), message);
  }

  private runClear(request$: Observable<void>, message: string): void {
    this.busy.set(true);
    this.clearProblem.set(null);
    request$.subscribe({
      next: () => {
        this.busy.set(false);
        this.announcement.set(message);
        this.pageIndex.set(0);
        this.reload();
      },
      error: (err) => {
        this.busy.set(false);
        this.clearProblem.set(toUiProblem(err).message);
      },
    });
  }

  protected startCorrection(purchase: Purchase): void {
    this.editError.set(null);
    this.editing.set(purchase.id);
  }

  /** Vacío = no se sabe. */
  protected correct(event: Event, purchase: Purchase, text: string): void {
    event.preventDefault();
    if (text.trim() && !PRICE_PATTERN.test(text.trim())) {
      this.editError.set('Un importe como 12,50');
      return;
    }
    this.api.correctTotal(purchase, parsePrice(text)).subscribe({
      next: () => {
        this.editing.set(null);
        this.reload();
      },
      error: (err) => this.editError.set(toUiProblem(err).message),
    });
  }

  /** Ofrece las otras compras de ese día: suelen venir en el mismo tique. */
  protected openReceipt(purchase: Purchase): void {
    if (purchase.receiptId) {
      this.receipts().view(purchase.name, purchase.receiptId);
      return;
    }
    const day = (p: Purchase) => new Date(p.purchasedAt).toDateString();
    const sameDay = this.page()!.items.filter(
      (p) => p.id !== purchase.id && !p.receiptId && day(p) === day(purchase),
    );
    this.receipts().attach(
      purchase.name,
      { purchaseIds: [purchase.id] },
      // Con el importe: el mismo día puede haber dos compras de lo mismo.
      sameDay.map((p) => ({
        id: p.id,
        name: p.total === null ? p.name : `${p.name} · ${toPrice(p.total)} €`,
      })),
    );
  }

  protected receiptChanged(message: string): void {
    this.announcement.set(message);
    this.reload();
  }

  protected reload(): void {
    this.refresh.update((n) => n + 1);
  }
}
