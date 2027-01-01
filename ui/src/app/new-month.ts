import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { BudgetApi, MonthBudget } from './budget.api';
import { monthName } from './months';
import { toUiProblem } from './problem';

/** Al empezar un mes pregunta con cuánto se cuenta. Mientras no se conteste vale lo del mes anterior. */
@Component({
  selector: 'ht-new-month',
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (budget().budget !== null && !budget().confirmed) {
      <aside aria-label="Presupuesto del mes">
        <p>
          <strong>Empieza {{ month() }}. ¿Con cuánto cuentas este mes?</strong>
          @if (problem(); as message) {
            <span role="alert">{{ message }}</span>
          }
        </p>
        <button
          type="button"
          class="button button-primary"
          [disabled]="busy()"
          (click)="keepAmount()"
        >
          Con {{ budget().budget | currency: 'EUR' }}, igual
        </button>
        <button type="button" class="button button-ghost" (click)="changeAsked.emit()">
          Cambiarlo
        </button>
      </aside>
    }
  `,
  styles: `
    aside {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-block: 14px 18px;
      padding: 14px 18px;
      border-radius: 20px;
      background: var(--ht-color-primary-soft);
    }
    p {
      flex: 1 1 260px;
      display: grid;
      margin: 0;
    }
    span {
      color: var(--ht-color-danger);
    }
  `,
})
export class NewMonth {
  readonly spaceId = input.required<string>();
  readonly budget = input.required<MonthBudget>();
  readonly confirmed = output<void>();
  readonly changeAsked = output<void>();

  private readonly api = inject(BudgetApi);
  protected readonly month = computed(() =>
    monthName(this.budget().month).split(' ')[0].toLowerCase(),
  );
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected keepAmount(): void {
    const { budget: amount, shares } = this.budget();
    this.busy.set(true);
    this.problem.set(null);
    this.api
      .save(this.spaceId(), {
        amount: amount!,
        shares: shares.flatMap(({ placeId, percentage }) =>
          placeId ? { placeId, percentage } : [],
        ),
      })
      .subscribe({
        next: () => this.confirmed.emit(),
        error: (err) => {
          this.busy.set(false);
          this.problem.set(toUiProblem(err).message);
        },
      });
  }
}
