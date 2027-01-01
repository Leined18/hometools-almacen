import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { BudgetApi, BudgetInput, MonthBudget } from './budget.api';
import { contextOf } from './context';
import { toUiProblem, UiProblem } from './problem';
import { Place, SpaceKind } from './spaces.api';
import { parsePrice, PRICE_PATTERN, toPrice } from './units';

/** Cuánto se quiere gastar al mes y, si se quiere, qué parte es de cada lugar. */
@Component({
  selector: 'ht-budget-form',
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form (submit)="submit($event)" novalidate>
      @if (problem(); as p) {
        <p class="alert alert-error" role="alert">
          {{ p.fieldErrors['shares'] ?? p.fieldErrors['amount'] ?? p.message }}
        </p>
      }
      <label class="field">
        <span>Presupuesto al mes (€)</span>
        <input
          name="amount"
          inputmode="decimal"
          autocomplete="off"
          [placeholder]="example()"
          [value]="amountText()"
          (input)="amountText.set($any($event.target).value)"
          [attr.aria-invalid]="attempted() && !amount()"
          aria-describedby="err-budget-amount"
        />
        <small id="err-budget-amount" class="field-error">
          {{ attempted() && !amount() ? 'Un importe mayor que cero, como ' + example() : '' }}
        </small>
      </label>

      @if (places().length > 0) {
        <fieldset>
          <legend>Reparto por lugares (opcional)</legend>
          <p class="field-hint">
            Lo que no repartas queda como común. Los lugares con 0 % gastan de ahí. Lo que un lugar
            no gaste se le guarda para los meses siguientes.
          </p>
          <button
            type="button"
            class="button button-ghost button-sm"
            [disabled]="!amount()"
            (click)="suggest()"
          >
            Repartir según lo que gasto
          </button>
          <p class="field-hint" role="status">{{ suggestion() }}</p>
          <ul>
            @for (place of places(); track place.id) {
              <li>
                <label [for]="'share-' + place.id">{{ place.name }}</label>
                <span class="money">{{ part(percentages()[place.id]) | currency: 'EUR' }}</span>
                <input
                  [id]="'share-' + place.id"
                  type="number"
                  inputmode="numeric"
                  min="0"
                  max="100"
                  step="1"
                  [value]="percentages()[place.id] ?? 0"
                  (input)="setPercentage(place.id, $any($event.target).value)"
                />
                <span aria-hidden="true">%</span>
              </li>
            }
            <li class="common">
              <span>Común</span>
              <span class="money">{{ part(common()) | currency: 'EUR' }}</span>
              <output aria-label="Porcentaje común">{{ common() }}</output>
              <span aria-hidden="true">%</span>
            </li>
          </ul>
          <p class="field-error" role="alert">
            @if (common() < 0) {
              Te pasas del 100 %: quita {{ -common() }} %.
            } @else if (!valid()) {
              Usa porcentajes enteros entre 0 y 100.
            }
          </p>
        </fieldset>
      }

      <footer class="dialog-actions">
        @if (current().budget !== null) {
          <button
            type="button"
            class="button button-danger-ghost push-left"
            [disabled]="busy()"
            (click)="removed.emit()"
          >
            Quitar
          </button>
        }
        <button type="button" class="button button-ghost" (click)="cancelled.emit()">
          Cancelar
        </button>
        <button type="submit" class="button button-primary" [disabled]="busy()">
          {{ busy() ? 'Guardando…' : 'Guardar' }}
        </button>
      </footer>
    </form>
  `,
  styles: `
    fieldset {
      margin: 16px 0 0;
      padding: 0;
      border: 0;
    }
    legend {
      padding: 0;
      font-weight: 650;
    }
    ul {
      list-style: none;
      margin: 8px 0 0;
      padding: 0;
    }
    li {
      display: grid;
      grid-template-columns: 1fr auto 72px auto;
      align-items: center;
      gap: 10px;
      min-height: 52px;
      border-top: 1px solid var(--ht-color-border);
    }
    label,
    .common span:first-child {
      overflow-wrap: anywhere;
    }
    .money {
      color: var(--ht-color-text-muted);
      font-variant-numeric: tabular-nums;
    }
    li input {
      width: 100%;
      min-height: 44px;
      padding: 0 8px;
      border: 1px solid var(--ht-color-border);
      border-radius: 10px;
      background: var(--ht-color-surface);
      text-align: right;
    }
    output {
      padding-right: 9px;
      text-align: right;
    }
    .common {
      font-weight: 650;
    }
  `,
})
export class BudgetForm {
  readonly spaceId = input.required<string>();
  readonly kind = input.required<SpaceKind>();
  readonly current = input.required<MonthBudget>();
  readonly places = input.required<Place[]>();
  readonly busy = input(false);
  readonly problem = input<UiProblem | null>(null);
  readonly submitted = output<BudgetInput>();
  readonly removed = output<void>();
  readonly cancelled = output<void>();

  private readonly api = inject(BudgetApi);
  /** Qué ha pasado al pedir un reparto. */
  protected readonly suggestion = signal('');
  protected readonly example = computed(() => contextOf(this.kind()).budget.amountExample);
  protected readonly attempted = signal(false);
  protected readonly amountText = linkedSignal(() => toPrice(this.current().budget));
  protected readonly percentages = linkedSignal<Record<string, number>>(() =>
    Object.fromEntries(
      this.current()
        .shares.filter((share) => share.placeId !== null)
        .map((share) => [share.placeId, share.percentage]),
    ),
  );

  protected readonly amount = computed(() => {
    const text = this.amountText().trim();
    return PRICE_PATTERN.test(text) ? parsePrice(text) : null;
  });
  protected readonly common = computed(
    () => 100 - Object.values(this.percentages()).reduce((sum, p) => sum + p, 0),
  );
  protected readonly valid = computed(
    () =>
      this.common() >= 0 &&
      Object.values(this.percentages()).every((p) => Number.isInteger(p) && p >= 0 && p <= 100),
  );

  protected setPercentage(placeId: string, text: string): void {
    this.percentages.update((all) => ({ ...all, [placeId]: Number(text) }));
  }

  /** Propone el reparto que sale de lo gastado estos meses. No se guarda hasta que se acepta. */
  protected suggest(): void {
    this.api.suggestion(this.spaceId(), this.amount()!).subscribe({
      next: (shares) => {
        if (shares.length > 0) {
          this.percentages.set(
            Object.fromEntries(shares.map(({ placeId, percentage }) => [placeId, percentage])),
          );
        }
        this.suggestion.set(
          shares.length > 0
            ? 'Según lo que habéis gastado los últimos meses. Cámbialo si quieres.'
            : 'Aún no hay compras con lugar para poder calcularlo.',
        );
      },
      error: (err) => this.suggestion.set(toUiProblem(err).message),
    });
  }

  protected part(percentage: number | undefined): number {
    return ((this.amount() ?? 0) * Math.max(percentage ?? 0, 0)) / 100;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.attempted.set(true);
    const amount = this.amount();
    if (!amount || !this.valid()) {
      return;
    }
    this.submitted.emit({
      amount,
      shares: Object.entries(this.percentages())
        .filter(([, percentage]) => percentage > 0)
        .map(([placeId, percentage]) => ({ placeId, percentage })),
    });
  }
}
