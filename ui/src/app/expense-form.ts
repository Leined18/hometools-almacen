import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ExpenseInput } from './budget.api';
import { UiProblem } from './problem';
import { today } from './shopping-list';
import { Place } from './spaces.api';
import { parsePrice, PRICE_PATTERN } from './units';

const MESSAGES: Record<string, string> = {
  concept: 'Este campo es obligatorio',
  amount: 'Un importe mayor que cero, como 12,50',
  spentOn: 'Una fecha que no sea futura',
};

/** Un gasto que no viene de la lista, como una reparación o un recibo. */
@Component({
  selector: 'ht-expense-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (problem(); as p) {
        <p class="alert alert-error" role="alert">{{ p.message }}</p>
      }
      <div class="form-grid">
        <label class="field field-wide">
          <span>En qué</span>
          <input
            formControlName="concept"
            maxlength="120"
            autocomplete="off"
            placeholder="Fontanero"
            [attr.aria-invalid]="!!errorFor('concept')"
            aria-describedby="err-expense-concept"
          />
          <small id="err-expense-concept" class="field-error">{{ errorFor('concept') }}</small>
        </label>
        <label class="field">
          <span>Importe (€)</span>
          <input
            formControlName="amount"
            inputmode="decimal"
            autocomplete="off"
            [attr.aria-invalid]="!!errorFor('amount')"
            aria-describedby="err-expense-amount"
          />
          <small id="err-expense-amount" class="field-error">{{ errorFor('amount') }}</small>
        </label>
        <label class="field">
          <span>Fecha</span>
          <input
            type="date"
            formControlName="spentOn"
            [attr.max]="maxDate()"
            [attr.aria-invalid]="!!errorFor('spentOn')"
            aria-describedby="err-expense-date"
          />
          <small id="err-expense-date" class="field-error">{{ errorFor('spentOn') }}</small>
        </label>
        <label class="field field-wide">
          <span>Lugar al que se carga</span>
          <select formControlName="location">
            <option value="">Ninguno (común)</option>
            @for (place of places(); track place.id) {
              <option [value]="place.name">{{ place.name }}</option>
            }
          </select>
        </label>
      </div>
      <footer class="dialog-actions">
        <button type="button" class="button button-ghost" (click)="cancelled.emit()">
          Cancelar
        </button>
        <button type="submit" class="button button-primary" [disabled]="busy()">
          {{ busy() ? 'Guardando…' : 'Apuntar' }}
        </button>
      </footer>
    </form>
  `,
})
export class ExpenseForm {
  readonly places = input.required<Place[]>();
  readonly busy = input(false);
  readonly problem = input<UiProblem | null>(null);
  readonly submitted = output<ExpenseInput>();
  readonly cancelled = output<void>();

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly attempted = signal(false);
  protected readonly maxDate = signal(today());

  readonly form = this.fb.group({
    concept: ['', [Validators.required, Validators.pattern(/\S/)]],
    amount: ['', [Validators.required, Validators.pattern(PRICE_PATTERN)]],
    spentOn: [today(), Validators.required],
    location: [''],
  });

  reset(): void {
    this.maxDate.set(today());
    this.form.reset({ spentOn: today() });
    this.attempted.set(false);
  }

  protected errorFor(field: 'concept' | 'amount' | 'spentOn'): string {
    if (this.attempted() && !this.isValid(field)) {
      return MESSAGES[field];
    }
    return this.problem()?.fieldErrors[field] ?? '';
  }

  protected submit(): void {
    this.attempted.set(true);
    if (!(['concept', 'amount', 'spentOn'] as const).every((field) => this.isValid(field))) {
      return;
    }
    const v = this.form.getRawValue();
    this.submitted.emit({
      concept: v.concept.trim(),
      amount: parsePrice(v.amount)!,
      spentOn: v.spentOn,
      location: v.location || null,
    });
  }

  private isValid(field: 'concept' | 'amount' | 'spentOn'): boolean {
    const { value, valid } = this.form.controls[field];
    if (field === 'amount') return valid && parsePrice(value)! > 0;
    return valid && (field !== 'spentOn' || value <= this.maxDate());
  }
}
