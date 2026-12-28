import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, EMPTY, forkJoin, Observable, of, switchMap } from 'rxjs';
import { BudgetApi, MonthBudget } from './budget.api';
import { Dialog } from './dialog';
import { Icon } from './icon';
import { ItemsApi, NO_FACETS } from './items.api';
import { classesOf, listInfo, listsFor } from './lists';
import { pictogramFor, sameText } from './pictogram';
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
import {
  PurchaseInput,
  ShoppingApi,
  ShoppingEntry,
  ShoppingInput,
  ShoppingList,
} from './shopping.api';
import { Space } from './spaces.api';
import { StoreMode } from './store-mode';
import { StoreTrips } from './store-trips';
import { formatQuantity } from './units';

const ALL: Omit<ShoppingFilter, 'list'> = {
  later: false,
  location: null,
  category: '',
  order: 'category',
};

/** Valor del filtro para lo que no tiene lugar; ningún lugar puede llamarse así, porque se recortan los espacios. */
const NO_PLACE = ' ';

/** La lista de compras de un espacio: apuntar, filtrar y comprar. */
@Component({
  selector: 'ht-shopping',
  imports: [CurrencyPipe, DatePipe, Dialog, Icon, PurchaseForm, ShoppingForm, StoreMode],
  host: { '(window:online)': 'sendBought()' },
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
  protected readonly usual = computed(() => listsFor(this.space().kind)[0].id);

  protected readonly noPlace = NO_PLACE;
  protected readonly today = today();
  protected readonly quantity = formatQuantity;
  protected readonly pictogram = pictogramFor;
  private readonly trips = inject(StoreTrips);
  /** Comprado en la tienda y sin enviar todavía. */
  protected readonly waiting = this.trips.waiting;
  protected readonly storeNotice = signal('');
  private readonly received = signal<ShoppingEntry[] | null>(null);
  /** Lo que falta por comprar, contando lo que aún no sabe el servidor. */
  protected readonly entries = computed(
    () =>
      this.received()?.filter(({ id }) => !this.waiting().some((sold) => sold.id === id)) ?? null,
  );
  protected readonly facets = signal(NO_FACETS);
  /** En qué lista está lo que se edita: puede cambiar antes de guardar. */
  protected readonly formList = linkedSignal<ShoppingList>(() => this.usual());
  protected readonly toPick = computed(() =>
    classesOf(this.formList(), this.space().kind, this.entries() ?? [], this.facets().categories),
  );
  private readonly budget = signal<MonthBudget | null>(null);
  protected readonly problem = signal<UiProblem | null>(null);
  protected readonly addProblem = signal<string | null>(null);
  protected readonly dialogProblem = signal<UiProblem | null>(null);
  protected readonly selected = signal<ShoppingEntry | null>(null);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly announcement = signal('');
  /** Empieza en la primera lista de su clase de espacio. */
  protected readonly filter = linkedSignal<ShoppingFilter>(() => ({
    ...ALL,
    list: this.usual(),
  }));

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
  /** Las clases de la lista, con cuántas cosas hay en cada una. */
  protected readonly classes = computed(() => {
    const { list, later } = this.filter();
    const entries = this.entries() ?? [];
    const here = entries.filter((entry) => entry.list === list && entry.later === later);
    return classesOf(list, this.space().kind, entries).map((name) => ({
      name,
      count: here.filter((entry) => sameText(entry.category ?? '', name)).length,
    }));
  });
  protected readonly info = computed(() => listInfo(this.filter().list, this.space().kind));
  protected readonly lists = computed(() =>
    listsFor(this.space().kind).map((list) => {
      const entries = (this.entries() ?? []).filter((entry) => entry.list === list.id);
      const later = entries.filter((entry) => entry.later).length;
      return { ...list, now: entries.length - later, later };
    }),
  );

  constructor() {
    toObservable(this.spaceId)
      .pipe(takeUntilDestroyed())
      .subscribe((id) => {
        this.trips.load(id);
        void this.sendBought();
      });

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
        this.received.set(entries);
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

  protected openList(list: ShoppingList): void {
    this.addProblem.set(null);
    this.change({ list, location: null, category: '' });
  }

  /** Volver a tocar la clase elegida las muestra todas. */
  protected pickClass(name: string): void {
    this.change({ category: this.filter().category === name ? '' : name });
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
    const { list, later, category } = this.filter();
    this.api
      .add(this.spaceId(), { name: value, list, later, category: category || null })
      .subscribe({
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
          this.addProblem.set(
            problem.fieldErrors['name'] ?? this.whereIs(value) ?? problem.message,
          );
        },
      });
  }

  protected startNew(name: HTMLInputElement): void {
    this.selected.set(null);
    this.openForm({
      name: name.value.trim(),
      list: this.filter().list,
      category: this.filter().category || null,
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
  /** Lo que se compró sin cobertura llega al almacén en cuanto se puede. */
  protected async sendBought(): Promise<void> {
    const before = this.waiting().length;
    if (before === 0) return;
    const rejected = await this.trips.send(this.spaceId());
    this.storeNotice.set(
      rejected.length
        ? `No se pudo guardar ${rejected.map(({ name }) => name).join(', ')}: sigue en la lista.`
        : '',
    );
    // Sin cobertura no ha salido nada: la lista que se ve sigue valiendo.
    if (this.waiting().length < before) this.reload();
  }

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
    this.formList.set(entry.list ?? this.usual());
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

  /** Lo mismo no puede estar en dos listas: se dice en cuál está. */
  private whereIs(name: string): string | null {
    const entry = this.entries()?.find((e) => sameText(e.name, name));
    if (!entry) {
      return null;
    }
    const future = entry.later ? ', en compras futuras' : '';
    return `«${entry.name}» ya está en ${listInfo(entry.list, this.space().kind).name}${future}.`;
  }

  private inUse(value: (entry: ShoppingEntry) => string | null): string[] {
    const { list, later } = this.filter();
    const month = (this.entries() ?? []).filter(
      (entry) => entry.list === list && entry.later === later,
    );
    return [...new Set(month.map(value).filter((v): v is string => v !== null))].sort((a, b) =>
      a.localeCompare(b, 'es'),
    );
  }
}
