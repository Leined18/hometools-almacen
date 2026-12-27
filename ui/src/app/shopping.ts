import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, EMPTY, forkJoin, Observable, of, switchMap } from 'rxjs';
import { BudgetApi, MonthBudget } from './budget.api';
import { categoriesToPick } from './categories';
import { Dialog } from './dialog';
import { Icon } from './icon';
import { Facets, ItemsApi } from './items.api';
import { pictogramFor } from './pictogram';
import { toUiProblem, UiProblem } from './problem';
import { PurchaseForm } from './purchase-form';
import { ShoppingForm } from './shopping-form';
import {
  filterEntries,
  groupEntries,
  ShoppingFilter,
  ShoppingOrder,
  today,
  totalOf,
} from './shopping-list';
import { PurchaseInput, ShoppingApi, ShoppingEntry, ShoppingInput } from './shopping.api';
import { Space } from './spaces.api';
import { formatQuantity } from './units';

const NO_FACETS: Facets = { categories: [], locations: [], lowCount: 0, expiringCount: 0 };
const ALL: ShoppingFilter = { later: false, location: null, category: '', order: 'category' };

/** Valor del filtro para lo que no tiene lugar; ningún lugar puede llamarse así, porque se recortan los espacios. */
const NO_PLACE = ' ';

/** La lista de compras de un espacio: apuntar, filtrar y comprar. */
@Component({
  selector: 'ht-shopping',
  imports: [CurrencyPipe, DatePipe, Dialog, Icon, PurchaseForm, ShoppingForm],
  templateUrl: './shopping.html',
  styleUrl: './shopping.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shopping {
  readonly space = input.required<Space>();

  private readonly api = inject(ShoppingApi);
  private readonly items = inject(ItemsApi);
  private readonly budgetApi = inject(BudgetApi);
  private readonly formDialog = viewChild.required<Dialog>('formDialog');
  private readonly buyDialog = viewChild.required<Dialog>('buyDialog');
  private readonly form = viewChild.required(ShoppingForm);
  private readonly buyForm = viewChild.required(PurchaseForm);

  private readonly spaceId = computed(() => this.space().id);
  private readonly refresh = signal(0);

  protected readonly noPlace = NO_PLACE;
  protected readonly today = today();
  protected readonly quantity = formatQuantity;
  protected readonly pictogram = pictogramFor;
  protected readonly entries = signal<ShoppingEntry[] | null>(null);
  protected readonly facets = signal(NO_FACETS);
  protected readonly toPick = computed(() =>
    categoriesToPick(this.facets().categories, this.space().kind),
  );
  private readonly budget = signal<MonthBudget | null>(null);
  protected readonly problem = signal<UiProblem | null>(null);
  protected readonly addProblem = signal<string | null>(null);
  protected readonly dialogProblem = signal<UiProblem | null>(null);
  protected readonly selected = signal<ShoppingEntry | null>(null);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly announcement = signal('');
  protected readonly filter = signal(ALL);

  protected readonly shown = computed(() => filterEntries(this.entries() ?? [], this.filter()));
  protected readonly groups = computed(() => groupEntries(this.shown(), this.filter().order));
  protected readonly total = computed(() => totalOf(this.shown()));
  /** Lo que queda este mes: del lugar elegido si tiene parte propia, o de todo. */
  protected readonly balance = computed(() => {
    const { later, location } = this.filter();
    const budget = this.budget();
    if (later || budget?.budget == null) return null;
    return budget.shares.find((share) => share.name && share.name === location) ?? budget;
  });
  protected readonly filtered = computed(
    () => this.filter().location !== null || !!this.filter().category,
  );
  /** Solo los que sirven para filtrar lo que hay en la lista. */
  protected readonly locations = computed(() => this.inUse((entry) => entry.location));
  protected readonly categories = computed(() => this.inUse((entry) => entry.category));

  constructor() {
    combineLatest([toObservable(this.spaceId), toObservable(this.refresh)])
      .pipe(
        switchMap(([id]) =>
          forkJoin([
            this.api.list(id),
            this.items.facets(id).pipe(catchError(() => of(NO_FACETS))),
            this.budgetApi.month(id).pipe(catchError(() => of(null))),
          ]).pipe(
            catchError((err) => {
              this.problem.set(toUiProblem(err));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(([entries, facets, budget]) => {
        this.problem.set(null);
        this.entries.set(entries);
        this.facets.set(facets);
        this.budget.set(budget);
      });
  }

  // --- Filtrar y ordenar ---
  protected change(change: Partial<ShoppingFilter>): void {
    this.filter.update((filter) => ({ ...filter, ...change }));
  }

  protected filterPlace(value: string): void {
    this.change({ location: value === '' ? null : value.trim() });
  }

  protected orderBy(value: string): void {
    this.change({ order: value as ShoppingOrder });
  }

  protected show(later: boolean): void {
    this.change({ later, location: null, category: '' });
  }

  protected reload(): void {
    this.refresh.update((n) => n + 1);
  }

  // --- Apuntar ---
  protected quickAdd(event: Event, name: HTMLInputElement): void {
    event.preventDefault();
    const value = name.value.trim();
    if (!value || this.busy()) {
      return;
    }
    this.addProblem.set(null);
    this.busy.set(true);
    this.api.add(this.spaceId(), { name: value, later: this.filter().later }).subscribe({
      next: () => {
        this.busy.set(false);
        name.value = '';
        name.focus();
        this.announcement.set(`${value}: añadido a la lista`);
        this.reload();
      },
      error: (err) => {
        this.busy.set(false);
        const problem = toUiProblem(err);
        this.addProblem.set(problem.fieldErrors['name'] ?? problem.message);
      },
    });
  }

  protected startNew(name: HTMLInputElement): void {
    this.selected.set(null);
    this.openForm({
      name: name.value.trim(),
      later: this.filter().later,
      location: this.filter().location,
    });
    name.value = '';
  }

  protected edit(entry: ShoppingEntry): void {
    this.selected.set(entry);
    this.openForm(entry);
  }

  protected save(input: ShoppingInput): void {
    const entry = this.selected();
    this.run(
      entry ? this.api.update(entry, input) : this.api.add(this.spaceId(), input),
      this.formDialog(),
      `${input.name}: guardado`,
    );
  }

  protected remove(): void {
    const entry = this.selected();
    if (entry) {
      this.run(this.api.remove(entry), this.formDialog(), `${entry.name}: quitado de la lista`);
    }
  }

  // --- Comprar ---
  protected startPurchase(entry: ShoppingEntry): void {
    this.selected.set(entry);
    this.dialogProblem.set(null);
    this.buyForm().load(entry);
    this.buyDialog().open();
  }

  protected purchase(input: PurchaseInput): void {
    const entry = this.selected();
    if (entry) {
      this.run(
        this.api.purchase(entry, input),
        this.buyDialog(),
        `${entry.name}: comprado y guardado en el almacén`,
      );
    }
  }

  private openForm(entry: Partial<ShoppingEntry>): void {
    this.editing.set(this.selected() !== null);
    this.addProblem.set(null);
    this.dialogProblem.set(null);
    this.form().load(entry);
    this.formDialog().open();
  }

  private run(request$: Observable<unknown>, dialog: Dialog, message: string): void {
    this.busy.set(true);
    this.dialogProblem.set(null);
    request$.subscribe({
      next: () => {
        this.busy.set(false);
        dialog.close();
        this.announcement.set(message);
        this.reload();
      },
      error: (err) => {
        this.busy.set(false);
        this.dialogProblem.set(toUiProblem(err));
        // Quizá otra persona lo compró o lo cambió: detrás del diálogo se ve lo que hay ahora.
        this.reload();
      },
    });
  }

  private inUse(value: (entry: ShoppingEntry) => string | null): string[] {
    const month = (this.entries() ?? []).filter((entry) => entry.later === this.filter().later);
    return [...new Set(month.map(value).filter((v): v is string => v !== null))].sort((a, b) =>
      a.localeCompare(b, 'es'),
    );
  }
}
