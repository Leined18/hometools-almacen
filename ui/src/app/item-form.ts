import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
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

const WHOLE = Validators.pattern(/^\d+$/);
const MAX_QUANTITY = Validators.max(1_000_000);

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
    quantity: ['1', [Validators.required, WHOLE, MAX_QUANTITY]],
    minQuantity: ['', [WHOLE, MAX_QUANTITY]],
    price: ['', Validators.pattern(/^\d{1,7}([.,]\d{1,2})?$/)],
    notes: [''],
    customValues: new FormRecord<FormControl<string>>({}),
  });

  /** Rellena el formulario de forma síncrona, antes de abrir el diálogo. */
  load(item: Item | null): void {
    const custom = new FormRecord<FormControl<string>>({});
    for (const field of this.fields()) {
      custom.addControl(field.id, this.fb.control(item?.customValues[field.id] ?? ''));
    }
    this.form.setControl('customValues', custom);
    this.shownFields.set(this.fields());
    this.form.patchValue({
      name: item?.name ?? '',
      category: item?.category ?? '',
      location: item?.location ?? '',
      quantity: String(item?.quantity ?? 1),
      minQuantity: item?.minQuantity?.toString() ?? '',
      price: item?.price?.toFixed(2).replace('.', ',') ?? '',
      notes: item?.notes ?? '',
    });
    this.attempted.set(false);
  }

  /** Mensaje de un campo: el de la API si lo hay; si no, el del formulario. */
  protected errorFor(field: string): string {
    const errors = this.control(field)?.errors;
    if (this.attempted() && errors) {
      if (errors['required'] || field === 'name') return 'Este campo es obligatorio';
      if (field === 'price') return 'Un precio como 12,50';
      return 'Un número entero, hasta 1.000.000';
    }
    return this.problem()?.fieldErrors[field] ?? '';
  }

  protected submit(): void {
    this.attempted.set(true);
    if (this.form.invalid) {
      return;
    }
    const v = this.form.getRawValue();
    this.submitted.emit({
      name: v.name.trim(),
      category: v.category.trim() || null,
      location: v.location.trim() || null,
      notes: v.notes.trim() || null,
      quantity: Number(v.quantity),
      minQuantity: v.minQuantity === '' ? null : Number(v.minQuantity),
      price: v.price === '' ? null : Number(v.price.replace(',', '.')),
      customValues: Object.fromEntries(
        Object.entries(v.customValues).filter(([, value]) => value.trim()),
      ),
    });
  }

  private control(field: string): AbstractControl | null {
    return this.form.get(field);
  }
}
