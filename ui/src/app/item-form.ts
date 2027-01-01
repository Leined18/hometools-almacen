import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  FormRecord,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MonthBudget } from './budget.api';
import { placesToPick } from './categories';
import { contextOf } from './context';
import { Expiry, Facets, Item, ItemInput, Where } from './items.api';
import { sameText } from './pictogram';
import { UiProblem } from './problem';
import { QuickPicks } from './quick-picks';
import { TagPicker } from './tag-picker';
import { CustomField, SpaceKind } from './spaces.api';
import {
  costOf,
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

type ExpiryRow = FormGroup<{ expiresOn: FormControl<string>; amount: FormControl<string> }>;

/** Formulario de alta y edición. Avisa antes de enviar con las mismas reglas que la API, que valida siempre. */
@Component({
  selector: 'ht-item-form',
  imports: [CurrencyPipe, QuickPicks, ReactiveFormsModule, TagPicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-form.html',
  styles: `
    .expiries {
      align-items: flex-start;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: 6px;
      padding: 0;
      font-weight: 600;
      font-size: 0.92rem;
    }
    .expiry {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
    }
    .expiry input {
      flex: 0 1 180px;
      min-width: 0;
    }
    .expiry input + input {
      flex-basis: 90px;
    }
  `,
})
export class ItemForm {
  readonly busy = input(false);
  readonly problem = input<UiProblem | null>(null);
  readonly kind = input.required<SpaceKind>();
  readonly facets = input.required<Facets>();
  /** Las que se ofrecen para elegir con un toque. */
  readonly categories = input<string[]>([]);
  readonly fields = input.required<CustomField[]>();
  /** Las cuentas del mes, para decir cuánto supone lo que se añade. */
  readonly budget = input<MonthBudget | null>(null);
  readonly submitted = output<ItemInput>();
  readonly cancelled = output<void>();

  protected readonly context = computed(() => contextOf(this.kind()));
  protected readonly places = computed(() => placesToPick(this.facets().locations, this.kind()));
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly attempted = signal(false);
  /** Los campos propios con los que se abrió: si cambian por detrás, el formulario no se descuadra. */
  protected readonly shownFields = signal<CustomField[]>([]);

  /** Sus etiquetas; la primera es la que lo agrupa. */
  readonly labels = signal<string[]>([]);
  private readonly picker = viewChild.required(TagPicker);

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    location: [''],
    quantity: ['1'],
    unit: ['ud' as InputUnit],
    minQuantity: [''],
    price: ['', Validators.pattern(PRICE_PATTERN)],
    notes: [''],
    customValues: new FormRecord<FormControl<string>>({}),
    expiries: new FormArray<ExpiryRow>([]),
  });

  protected readonly unitKeys = INPUT_UNIT_KEYS;
  protected readonly units = INPUT_UNITS;
  private readonly unit = toSignal(this.form.controls.unit.valueChanges, {
    initialValue: 'ud' as InputUnit,
  });
  protected readonly priceLabel = computed(() => PRICE_LABELS[INPUT_UNITS[this.unit()].unit]);

  private readonly typed = toSignal(this.form.valueChanges);
  /** Qué parte del presupuesto del mes supone, y la que recibe hoy su lugar. */
  protected readonly weight = computed(() => {
    const typed = this.typed();
    const budget = this.budget();
    const quantity = parseAmount(typed?.quantity ?? '', typed?.unit ?? 'ud');
    const price = parsePrice(typed?.price ?? '');
    if (!budget?.budget || !quantity || !price) return null;
    const cost = costOf(price, quantity, INPUT_UNITS[typed!.unit!].unit)!;
    const place = typed!.location?.trim();
    const share = budget.shares.find((other) => place && sameText(other.name ?? '', place));
    return {
      cost,
      percentage: Math.max(1, Math.round((cost / budget.budget) * 100)),
      place,
      share: share?.percentage ?? null,
    };
  });

  /**
   * Rellena el formulario de forma síncrona, antes de abrir el diálogo.
   *
   * @param where dónde se propone guardar lo nuevo
   */
  load(item: Item | null, where: Where | null = item): void {
    const custom = new FormRecord<FormControl<string>>({});
    for (const field of this.fields()) {
      custom.addControl(field.id, this.fb.control(item?.customValues[field.id] ?? ''));
    }
    this.form.setControl('customValues', custom);
    this.shownFields.set(this.fields());
    const quantity = item?.quantity ?? 1;
    const unit = inputUnitFor(quantity, item?.unit ?? 'UNIT');
    this.labels.set([where?.category ?? [], item?.tags ?? []].flat());
    this.form.patchValue({
      name: item?.name ?? '',
      location: where?.location ?? '',
      quantity: toAmount(quantity, unit),
      unit,
      minQuantity: item?.minQuantity == null ? '' : toAmount(item.minQuantity, unit),
      price: toPrice(item?.price),
      notes: item?.notes ?? '',
    });
    this.form.setControl(
      'expiries',
      new FormArray((item?.expiries ?? []).map((expiry) => this.expiryRow(expiry, unit))),
    );
    this.attempted.set(false);
  }

  /** Una fecha más, para lo que aún no tiene. */
  protected addExpiry(): void {
    const unit = this.form.controls.unit.value;
    const dated = this.form.controls.expiries.controls
      .map((row) => parseAmount(row.controls.amount.value, unit) ?? 0)
      .reduce((sum, quantity) => sum + quantity, 0);
    const quantity = Math.max((this.quantity() ?? 0) - dated, 0);
    this.form.controls.expiries.push(this.expiryRow({ expiresOn: '', quantity }, unit));
  }

  /** Mensaje de un campo: el de la API si lo hay; si no, el del formulario. */
  protected errorFor(field: string): string {
    if (this.attempted()) {
      if (field === 'expiries' && this.expiriesProblem()) {
        return this.expiriesProblem();
      }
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
    const expiries = this.expiries();
    if (
      this.form.invalid ||
      quantity === null ||
      minQuantity === undefined ||
      this.expiriesProblem()
    ) {
      return;
    }
    const v = this.form.getRawValue();
    const [category = null, ...tags] = this.picker().commit();
    this.submitted.emit({
      name: v.name.trim(),
      category,
      tags,
      location: v.location.trim() || null,
      notes: v.notes.trim() || null,
      quantity,
      unit: INPUT_UNITS[v.unit].unit,
      minQuantity,
      price: parsePrice(v.price),
      customValues: Object.fromEntries(
        Object.entries(v.customValues).filter(([, value]) => value.trim()),
      ),
      expiries: expiries as Expiry[],
    });
  }

  private quantity(): number | null {
    return parseAmount(this.form.controls.quantity.value, this.form.controls.unit.value);
  }

  private expiries(): { expiresOn: string; quantity: number | null }[] {
    return this.form.controls.expiries.getRawValue().map(({ expiresOn, amount }) => ({
      expiresOn,
      quantity: parseAmount(amount, this.form.controls.unit.value),
    }));
  }

  private expiriesProblem(): string {
    const expiries = this.expiries();
    if (expiries.some((expiry) => !expiry.expiresOn || !expiry.quantity)) {
      return 'Pon la fecha y una cantidad mayor que cero, o quítala';
    }
    const dated = expiries.reduce((sum, expiry) => sum + expiry.quantity!, 0);
    return dated > (this.quantity() ?? Infinity) ? 'Las fechas suman más de lo que hay' : '';
  }

  private expiryRow({ expiresOn, quantity }: Expiry, unit: InputUnit): ExpiryRow {
    return this.fb.group({ expiresOn: [expiresOn], amount: [toAmount(quantity, unit)] });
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
