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
import {
  AbstractControl,
  FormControl,
  FormRecord,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Facets, Item, ItemInput } from './items.api';
import { UiProblem } from './problem';
import { CustomField } from './spaces.api';
import {
  INPUT_UNIT_KEYS,
  INPUT_UNITS,
  InputUnit,
  inputUnitFor,
  parseAmount,
  parsePrice,
  PRICE_LABELS,
  PRICE_PATTERN,
  toAmount,
  toPrice,
} from './units';

/** Formulario de alta y edición. Avisa antes de enviar con las mismas reglas que la API, que valida siempre. */
@Component({
  selector: 'ht-item-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-form.html',
})
export class ItemForm {
  readonly busy = input(false);
  readonly problem = input<UiProblem | null>(null);
  readonly facets = input.required<Facets>();
  readonly fields = input.required<CustomField[]>();
  readonly submitted = output<ItemInput>();
  readonly cancelled = output<void>();

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly attempted = signal(false);
  /** Los campos propios con los que se abrió: si cambian por detrás, el formulario no se descuadra. */
  protected readonly shownFields = signal<CustomField[]>([]);

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    category: [''],
    location: [''],
    quantity: ['1'],
    unit: ['ud' as InputUnit],
    minQuantity: [''],
    price: ['', Validators.pattern(PRICE_PATTERN)],
    notes: [''],
    customValues: new FormRecord<FormControl<string>>({}),
  });

  protected readonly unitKeys = INPUT_UNIT_KEYS;
  protected readonly units = INPUT_UNITS;
  private readonly unit = toSignal(this.form.controls.unit.valueChanges, {
    initialValue: 'ud' as InputUnit,
  });
  protected readonly priceLabel = computed(() => PRICE_LABELS[INPUT_UNITS[this.unit()].unit]);

  /** Rellena el formulario de forma síncrona, antes de abrir el diálogo. */
  load(item: Item | null): void {
    const custom = new FormRecord<FormControl<string>>({});
    for (const field of this.fields()) {
      custom.addControl(field.id, this.fb.control(item?.customValues[field.id] ?? ''));
    }
    this.form.setControl('customValues', custom);
    this.shownFields.set(this.fields());
    const quantity = item?.quantity ?? 1;
    const unit = inputUnitFor(quantity, item?.unit ?? 'UNIT');
    this.form.patchValue({
      name: item?.name ?? '',
      category: item?.category ?? '',
      location: item?.location ?? '',
      quantity: toAmount(quantity, unit),
      unit,
      minQuantity: item?.minQuantity == null ? '' : toAmount(item.minQuantity, unit),
      price: toPrice(item?.price),
      notes: item?.notes ?? '',
    });
    this.attempted.set(false);
  }

  /** Mensaje de un campo: el de la API si lo hay; si no, el del formulario. */
  protected errorFor(field: string): string {
    if (this.attempted()) {
      const invalidQuantity =
        (field === 'quantity' && this.quantity() === null) ||
        (field === 'minQuantity' && this.minQuantity() === undefined);
      if (invalidQuantity) {
        return INPUT_UNITS[this.unit()].factor === 1
          ? 'Un número entero, hasta 1.000.000'
          : 'Un número como 1,5, hasta 1000';
      }
      if (this.control(field)?.errors) {
        return field === 'price' ? 'Un precio como 12,50' : 'Este campo es obligatorio';
      }
    }
    return this.problem()?.fieldErrors[field] ?? '';
  }

  protected submit(): void {
    this.attempted.set(true);
    const quantity = this.quantity();
    const minQuantity = this.minQuantity();
    if (this.form.invalid || quantity === null || minQuantity === undefined) {
      return;
    }
    const v = this.form.getRawValue();
    this.submitted.emit({
      name: v.name.trim(),
      category: v.category.trim() || null,
      location: v.location.trim() || null,
      notes: v.notes.trim() || null,
      quantity,
      unit: INPUT_UNITS[v.unit].unit,
      minQuantity,
      price: parsePrice(v.price),
      customValues: Object.fromEntries(
        Object.entries(v.customValues).filter(([, value]) => value.trim()),
      ),
    });
  }

  private quantity(): number | null {
    return parseAmount(this.form.controls.quantity.value, this.form.controls.unit.value);
  }

  /** `null` si no se quiere aviso; `undefined` si lo escrito no vale. */
  private minQuantity(): number | null | undefined {
    const text = this.form.controls.minQuantity.value.trim();
    return text === '' ? null : (parseAmount(text, this.form.controls.unit.value) ?? undefined);
  }

  private control(field: string): AbstractControl | null {
    return this.form.get(field);
  }
}
