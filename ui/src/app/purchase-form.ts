import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { placesToPick } from './categories';
import { Facets } from './items.api';
import { UiProblem } from './problem';
import { QuickPicks } from './quick-picks';
import { usualPurchase } from './shopping-list';
import { PurchaseInput, ShoppingEntry } from './shopping.api';
import { SpaceKind } from './spaces.api';
import {
  costOf,
  INPUT_UNITS,
  InputUnit,
  inputUnitFor,
  parseAmount,
  parsePrice,
  PRICE_PATTERN,
  toAmount,
  toPrice,
} from './units';

/** Confirmar una compra: cuánto, por cuánto y dónde se guarda. Lo normal es solo pulsar «Comprado». */
@Component({
  selector: 'ht-purchase-form',
  imports: [QuickPicks, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (problem(); as p) {
        <p class="alert alert-error" role="alert">
          {{ p.fieldErrors['unit'] ?? p.message }}
        </p>
      }
      <div class="form-grid">
        <label class="field">
          <span>Cantidad ({{ units[unit()].label }})</span>
          <input
            formControlName="amount"
            inputmode="decimal"
            autocomplete="off"
            [attr.aria-invalid]="!!errorFor('quantity')"
            aria-describedby="err-buy-quantity"
            (input)="updateTotal()"
          />
          <small id="err-buy-quantity" class="field-error">{{ errorFor('quantity') }}</small>
        </label>
        <label class="field">
          <span>Total pagado (€)</span>
          <input
            formControlName="total"
            inputmode="decimal"
            autocomplete="off"
            placeholder="Si lo sabes"
            [attr.aria-invalid]="!!errorFor('total')"
            aria-describedby="err-buy-total"
          />
          <small id="err-buy-total" class="field-error">{{ errorFor('total') }}</small>
        </label>
        <div>
          <label class="field">
            <span>Dónde lo guardas</span>
            <input
              formControlName="location"
              maxlength="120"
              placeholder="Puedes colocarlo más tarde"
              aria-describedby="err-buy-location"
            />
            <small id="err-buy-location" class="field-error">{{ errorFor('location') }}</small>
          </label>
          <ht-quick-picks label="Lugares" [control]="form.controls.location" [values]="places()" />
        </div>
        <label class="field">
          <span>Caduca</span>
          <input
            type="date"
            formControlName="expiresOn"
            [attr.aria-invalid]="!!errorFor('expiries')"
            aria-describedby="err-buy-expiry"
          />
          <small id="err-buy-expiry" class="field-error">{{ errorFor('expiries') }}</small>
        </label>
      </div>
      <footer class="dialog-actions">
        <button type="button" class="button button-ghost" (click)="cancelled.emit()">
          Cancelar
        </button>
        <button type="submit" class="button button-primary" [disabled]="busy()">
          {{ busy() ? 'Guardando…' : 'Comprado' }}
        </button>
      </footer>
    </form>
  `,
})
export class PurchaseForm {
  readonly busy = input(false);
  readonly problem = input<UiProblem | null>(null);
  readonly kind = input.required<SpaceKind>();
  readonly facets = input.required<Facets>();
  readonly submitted = output<PurchaseInput>();
  readonly cancelled = output<void>();

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly places = computed(() => placesToPick(this.facets().locations, this.kind()));
  private readonly entry = signal<ShoppingEntry | null>(null);
  protected readonly units = INPUT_UNITS;
  protected readonly unit = signal<InputUnit>('ud');
  protected readonly attempted = signal(false);

  readonly form = this.fb.group({
    amount: [''],
    total: ['', Validators.pattern(PRICE_PATTERN)],
    location: [''],
    expiresOn: [''],
  });

  load(entry: ShoppingEntry): void {
    const { quantity, total, location } = usualPurchase(entry);
    const unit = inputUnitFor(quantity, entry.unit);
    this.entry.set(entry);
    this.unit.set(unit);
    this.form.reset({
      amount: toAmount(quantity, unit),
      total: toPrice(total),
      location: location ?? '',
    });
    this.attempted.set(false);
  }

  /** Mientras nadie escriba el total, sigue a la cantidad. */
  protected updateTotal(): void {
    const entry = this.entry();
    const quantity = this.quantity();
    if (entry && quantity && this.form.controls.total.pristine) {
      this.form.controls.total.setValue(toPrice(costOf(entry.price, quantity, entry.unit)));
    }
  }

  protected errorFor(field: string): string {
    if (this.attempted()) {
      if (field === 'quantity' && !this.quantity()) return 'Una cantidad mayor que cero';
      if (field === 'total' && this.form.controls.total.invalid) return 'Un importe como 12,50';
    }
    return this.problem()?.fieldErrors[field] ?? '';
  }

  protected submit(): void {
    this.attempted.set(true);
    const quantity = this.quantity();
    if (this.form.invalid || !quantity) {
      return;
    }
    const v = this.form.getRawValue();
    this.submitted.emit({
      quantity,
      total: parsePrice(v.total),
      location: v.location.trim() || null,
      expiresOn: v.expiresOn || null,
    });
  }

  private quantity(): number | null {
    return parseAmount(this.form.controls.amount.value, this.unit());
  }
}
