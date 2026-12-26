import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, EMPTY, switchMap } from 'rxjs';
import { PageOf } from './items.api';
import { toUiProblem, UiProblem } from './problem';
import { Purchase, ShoppingApi } from './shopping.api';
import { Space } from './spaces.api';
import { formatQuantity } from './units';

/** Histórico de compras: qué se compró, cuándo y por cuánto. */
@Component({
  selector: 'ht-purchases',
  imports: [CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problem(); as p) {
      <div class="placeholder" role="alert">
        <p>{{ p.message }}</p>
        <button type="button" class="button button-primary" (click)="reload()">Reintentar</button>
      </div>
    } @else if (page(); as p) {
      @if (p.items.length === 0) {
        <div class="placeholder">
          <p>Aún no hay compras. Aparecerán aquí al marcar algo de la lista como comprado.</p>
        </div>
      } @else {
        <ul class="list">
          @for (purchase of p.items; track purchase.id) {
            <li>
              <time [attr.datetime]="purchase.purchasedAt">
                {{ purchase.purchasedAt | date: 'd/M/y' }}
              </time>
              <span class="what">
                <strong>{{ purchase.name }}</strong>
                <small>
                  {{ quantity(purchase.quantity, purchase.unit) }}
                  · {{ purchase.location ?? 'Sin colocar' }}
                </small>
              </span>
              <span class="price">
                @if (purchase.total !== null) {
                  {{ purchase.total | currency: 'EUR' }}
                } @else {
                  <small>Sin precio</small>
                }
              </span>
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
  `,
  styles: `
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      border: 1px solid var(--ht-color-border);
      border-radius: var(--ht-radius-md);
      background: var(--ht-color-surface);
    }
    li {
      display: flex;
      align-items: center;
      gap: 16px;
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
      flex: 1;
      min-width: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 2px 12px;
      overflow-wrap: anywhere;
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
  private readonly refresh = signal(0);
  protected readonly pageIndex = signal(0);
  protected readonly quantity = formatQuantity;
  protected readonly page = signal<PageOf<Purchase> | null>(null);
  protected readonly problem = signal<UiProblem | null>(null);

  constructor() {
    combineLatest([
      toObservable(this.spaceId),
      toObservable(this.pageIndex),
      toObservable(this.refresh),
    ])
      .pipe(
        switchMap(([id, page]) =>
          this.api.history(id, page).pipe(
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

  protected reload(): void {
    this.refresh.update((n) => n + 1);
  }
}
