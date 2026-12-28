import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ExpenseInput, ExpenseKind, RecurringExpense, RecurringExpenseInput } from './budget.api';
import { contextOf } from './context';
import { UiProblem } from './problem';
import { chargeDates, FREQUENCIES } from './recurring';
import { today } from './shopping-list';
import { Place, SpaceKind } from './spaces.api';
import { parsePrice, PRICE_PATTERN, toPrice } from './units';

const MESSAGES: Record<string, string> = {
  concept: 'Este campo es obligatorio',
  amount: 'Un importe mayor que cero, como 12,50',
};

const ONCE = '0';

/** Con qué idea se abre: fijo empieza repitiéndose cada mes. */
export type NewExpense = ExpenseKind;

/** Un gasto que no viene de la lista: suelto, como una reparación, o que se repite, como el wifi. */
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
            [placeholder]="example()"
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
          <span>Se repite</span>
          <select formControlName="everyMonths" aria-describedby="expense-repeats">
            @if (!editing()) {
              <option [value]="once">No, solo esta vez</option>
            }
            @for (frequency of frequencies; track frequency.months) {
              <option [value]="frequency.months">{{ frequency.label }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span>{{ dateLabel() }}</span>
          <input
            type="date"
            formControlName="spentOn"
            [attr.min]="dates().min"
            [attr.max]="dates().max"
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
        @if (!repeats()) {
          <label class="check field-wide">
            <input type="checkbox" formControlName="extra" />
            <span>{{ words().isExtra }}</span>
          </label>
        }
      </div>
      <p id="expense-repeats" class="repeats">
        @if (editing()) {
          El cambio vale desde el próximo cobro. Lo ya apuntado se queda como está.
        } @else if (repeats()) {
          Se apuntará solo cada vez que llegue su fecha, y se resta del presupuesto antes que nada.
        }
      </p>
      <footer class="dialog-actions">
        <button type="button" class="button button-ghost" (click)="cancelled.emit()">
          Cancelar
        </button>
        <button type="submit" class="button button-primary" [disabled]="busy()">
          {{ busy() ? 'Guardando…' : editing() ? 'Guardar' : 'Apuntar' }}
        </button>
      </footer>
    </form>
  `,
  styles: `
    .repeats {
      margin: 12px 0 0;
      color: var(--ht-color-text-muted);
      font-size: 0.9rem;
    }
    .repeats:empty {
      display: none;
    }
  `,
})
export class ExpenseForm {
  readonly kind = input.required<SpaceKind>();
  readonly places = input.required<Place[]>();
  readonly busy = input(false);
  readonly problem = input<UiProblem | null>(null);
  readonly submitted = output<ExpenseInput>();
  readonly repeated = output<RecurringExpenseInput>();
  readonly cancelled = output<void>();

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly attempted = signal(false);
  protected readonly editing = signal<RecurringExpense | null>(null);
  protected readonly frequencies = FREQUENCIES;
  protected readonly once = ONCE;

  readonly form = this.fb.group({
    concept: ['', [Validators.required, Validators.pattern(/\S/)]],
    amount: ['', [Validators.required, Validators.pattern(PRICE_PATTERN)]],
    everyMonths: [ONCE],
    spentOn: [today(), Validators.required],
    location: [''],
    extra: [false],
  });

  private readonly everyMonths = toSignal(this.form.controls.everyMonths.valueChanges, {
    initialValue: ONCE,
  });
  protected readonly repeats = computed(() => this.everyMonths() !== ONCE);
  protected readonly extra = toSignal(this.form.controls.extra.valueChanges, {
    initialValue: false,
  });
  protected readonly words = computed(() => contextOf(this.kind()).budget);
  protected readonly example = computed(() => {
    const { fixedExample, extraExample, otherExample } = this.words();
    return this.repeats() ? fixedExample : this.extra() ? extraExample : otherExample;
  });
  protected readonly dateLabel = computed(() =>
    this.editing() ? 'Próximo cobro' : this.repeats() ? 'Primer cobro' : 'Fecha',
  );

  /** Lo deja listo para apuntar uno nuevo o, si se indica, para cambiar uno que se repite. */
  reset(editing: RecurringExpense | null = null, kind: NewExpense = 'OTHER'): void {
    this.editing.set(editing);
    this.form.reset(
      editing
        ? {
            concept: editing.concept,
            amount: toPrice(editing.amount),
            everyMonths: String(editing.everyMonths),
            spentOn: editing.nextOn,
            location: editing.location ?? '',
          }
        : {
            spentOn: today(),
            everyMonths: kind === 'FIXED' ? '1' : ONCE,
            extra: kind === 'EXTRA',
          },
    );
    this.attempted.set(false);
  }

  /** Se calcula al usarlo: la ventana puede seguir abierta al cambiar de día. */
  protected dates(): { min: string | null; max: string } {
    return this.repeats() ? chargeDates(!!this.editing()) : { min: null, max: today() };
  }

  protected errorFor(field: 'concept' | 'amount' | 'spentOn'): string {
    if (this.attempted() && !this.isValid(field)) {
      return field === 'spentOn' ? this.dateMessage() : MESSAGES[field];
    }
    const errors = this.problem()?.fieldErrors;
    return errors?.[field] ?? (field === 'spentOn' ? errors?.['nextOn'] : null) ?? '';
  }

  protected submit(): void {
    this.attempted.set(true);
    if (!(['concept', 'amount', 'spentOn'] as const).every((field) => this.isValid(field))) {
      return;
    }
    const v = this.form.getRawValue();
    const common = {
      concept: v.concept.trim(),
      amount: parsePrice(v.amount)!,
      location: v.location || null,
    };
    if (this.repeats()) {
      this.repeated.emit({ ...common, everyMonths: Number(v.everyMonths), nextOn: v.spentOn });
    } else {
      this.submitted.emit({ ...common, spentOn: v.spentOn, kind: v.extra ? 'EXTRA' : 'OTHER' });
    }
  }

  private dateMessage(): string {
    if (this.editing()) return 'Una fecha a partir de mañana, dentro de un año como mucho';
    return this.repeats()
      ? 'Hoy o una fecha posterior, dentro de un año como mucho'
      : 'Una fecha que no sea futura';
  }

  private isValid(field: 'concept' | 'amount' | 'spentOn'): boolean {
    const { value, valid } = this.form.controls[field];
    if (field === 'amount') return valid && parsePrice(value)! > 0;
    if (field === 'concept') return valid;
    const { min, max } = this.dates();
    return valid && value >= (min ?? '') && value <= max;
  }
}
