import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { asKnown, placesToPick } from './categories';
import { contextOf } from './context';
import { Facets } from './items.api';
import { sameText } from './pictogram';
import { UiProblem } from './problem';
import { Icon } from './icon';
import { listInfo, listsFor } from './lists';
import { SpaceKind } from './spaces.api';
import { QuickPicks } from './quick-picks';
import { Priority, ShoppingEntry, ShoppingInput, ShoppingList } from './shopping.api';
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

/** Todos los datos de algo por comprar. */
@Component({
  selector: 'ht-shopping-form',
  imports: [Icon, QuickPicks, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shopping-form.html',
  styleUrl: './shopping-form.css',
})
export class ShoppingForm {
  readonly busy = input(false);
  readonly problem = input<UiProblem | null>(null);
  readonly kind = input.required<SpaceKind>();
  readonly facets = input.required<Facets>();
  /** Las que se ofrecen para elegir con un toque. */
  readonly categories = input<string[]>([]);
  readonly editing = input(false);
  /** La lista elegida: cambia las clases y qué se pregunta. */
  readonly list = model.required<ShoppingList>();
  protected readonly lists = computed(() => listsFor(this.kind()));
  protected readonly context = computed(() => contextOf(this.kind()));
  protected readonly places = computed(() => placesToPick(this.facets().locations, this.kind()));
  protected readonly info = computed(() => listInfo(this.list(), this.kind()));
  readonly submitted = output<ShoppingInput>();
  readonly removed = output<void>();
  readonly cancelled = output<void>();

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly attempted = signal(false);
  protected readonly unitKeys = INPUT_UNIT_KEYS;
  protected readonly units = INPUT_UNITS;

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    category: [''],
    location: [''],
    amount: ['1'],
    unit: ['ud' as InputUnit],
    price: ['', Validators.pattern(PRICE_PATTERN)],
    priority: ['NORMAL' as Priority],
    neededBy: [''],
    later: [false],
    detail: [''],
  });

  private readonly unit = toSignal(this.form.controls.unit.valueChanges, {
    initialValue: 'ud' as InputUnit,
  });
  protected readonly priceLabel = computed(() => PRICE_LABELS[INPUT_UNITS[this.unit()].unit]);

  /** @param entry lo que se edita, o los datos con los que empezar algo nuevo */
  load(entry: Partial<ShoppingEntry>): void {
    const quantity = entry.quantity ?? 1;
    const unit = inputUnitFor(quantity, entry.unit ?? 'UNIT');
    this.form.setValue({
      name: entry.name ?? '',
      category: entry.category ?? '',
      location: entry.location ?? '',
      amount: toAmount(quantity, unit),
      unit,
      price: toPrice(entry.price),
      priority: entry.priority ?? 'NORMAL',
      neededBy: entry.neededBy ?? '',
      later: entry.later ?? false,
      detail: entry.detail ?? '',
    });
    this.attempted.set(false);
  }

  protected errorFor(field: string): string {
    if (this.attempted()) {
      if (field === 'name' && this.form.controls.name.invalid) return 'Este campo es obligatorio';
      if (field === 'price' && this.form.controls.price.invalid) return 'Un precio como 12,50';
      if (field === 'quantity' && !this.quantity()) return 'Una cantidad mayor que cero';
    }
    return this.problem()?.fieldErrors[field] ?? '';
  }

  /** Una clase de la lista anterior no sirve en la nueva. */
  protected choose(list: ShoppingList): void {
    const { category } = this.form.controls;
    if (list !== this.list() && this.info().categories.some((c) => sameText(c, category.value))) {
      category.setValue('');
    }
    this.list.set(list);
  }

  protected submit(): void {
    this.attempted.set(true);
    const quantity = this.quantity();
    if (this.form.invalid || !quantity) {
      return;
    }
    const v = this.form.getRawValue();
    this.submitted.emit({
      name: v.name.trim(),
      category: asKnown(v.category, this.categories()),
      location: v.location.trim() || null,
      quantity,
      unit: INPUT_UNITS[v.unit].unit,
      price: parsePrice(v.price),
      priority: v.priority,
      neededBy: v.neededBy || null,
      later: v.later,
      list: this.list(),
      detail: v.detail.trim() || null,
    });
  }

  private quantity(): number | null {
    return parseAmount(this.form.controls.amount.value, this.form.controls.unit.value);
  }
}
