import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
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
import { ListForm } from './list-form';
import { labelsUsed, labelsToPick, listInfo, listsFor, MAX_LISTS } from './lists';
import { pictogramFor, sameText } from './pictogram';
import { toUiProblem, UiProblem } from './problem';
import { PurchaseForm } from './purchase-form';
import { ShoppingForm } from './shopping-form';
import {
  filterEntries,
  groupEntries,
  repriced,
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
  SpaceList,
} from './shopping.api';
import { Space } from './spaces.api';
import { StoreMode } from './store-mode';
import { StoreTrips } from './store-trips';
import { readPosition, writePosition } from './stored';
import { Swipe } from './swipe';
import { costOf, formatQuantity, PRICE_LABELS } from './units';

const ALL: Omit<ShoppingFilter, 'list'> = {
  later: false,
  location: null,
  category: '',
  order: 'category',
};

/** Valor del filtro para lo que no tiene lugar; ningún lugar puede llamarse así, porque se recortan los espacios. */
const NO_PLACE = ' ';

/** La clave de la lista que se estaba viendo. */
const POSITION = 'almacen.lista';
/** Lo que se espera por si se sigue tocando la flecha: se guarda una vez, no una por euro. */
const PRICE_MS = 700;

/** Las listas de compras de un espacio: pasar de una a otra, apuntar, elegir lo de hoy y comprarlo. */
@Component({
  selector: 'ht-shopping',
  imports: [
    CurrencyPipe,
    DatePipe,
    Dialog,
    Icon,
    ListForm,
    PurchaseForm,
    ShoppingForm,
    StoreMode,
    Swipe,
  ],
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
  private readonly listDialog = viewChild.required<Dialog>('listDialog');
  private readonly formDialog = viewChild.required<Dialog>('formDialog');
  private readonly buyDialog = viewChild.required<Dialog>('buyDialog');
  private readonly form = viewChild.required(ShoppingForm);
  private readonly buyForm = viewChild.required(PurchaseForm);

  private readonly spaceId = computed(() => this.space().id);
  private readonly refresh = signal(0);
  private readonly receivedLists = signal<SpaceList[] | null>(null);
  /** Mientras llegan, la principal, que está siempre. */
  protected readonly ownLists = computed<SpaceList[]>(() => {
    const [{ id, name, icon }] = listsFor(this.space().kind);
    return this.receivedLists() ?? [{ code: id, name, icon, usual: true }];
  });
  protected readonly usual = computed(
    () => (this.ownLists().find((list) => list.usual) ?? this.ownLists()[0]).code,
  );

  protected readonly noPlace = NO_PLACE;
  protected readonly today = today();
  protected readonly quantity = formatQuantity;
  protected readonly per = PRICE_LABELS;
  protected readonly pictogram = pictogramFor;
  private readonly trips = inject(StoreTrips);
  /** Comprado en la tienda y sin enviar todavía. */
  protected readonly waiting = this.trips.waiting;
  protected readonly storeNotice = signal('');
  private readonly received = signal<ShoppingEntry[] | null>(null);
  /** Lo que falta por comprar, contando lo que aún no sabe el servidor. */
  protected readonly entries = computed(
    () =>
      this.received()
        ?.filter(({ id }) => !this.waiting().some((sold) => sold.id === id))
        .map((entry) => this.withDraft(entry)) ?? null,
  );
  /** Precios cambiados con las flechas que aún no se han guardado. */
  private readonly drafts = signal<Record<string, number | null>>({});
  private readonly saving = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly chosenIds = linkedSignal<string[]>(() => this.trips.chosen(this.space().id));
  /** Lo elegido para comprar ahora, de cualquier lista. */
  protected readonly chosen = computed(() =>
    (this.entries() ?? []).filter(({ id }) => this.chosenIds().includes(id)),
  );
  protected readonly chosenTotal = computed(() => totalOf(this.chosen()));
  protected readonly facets = signal(NO_FACETS);
  /** En qué lista está lo que se edita: puede cambiar antes de guardar. */
  protected readonly formList = linkedSignal<string>(() => this.usual());
  protected readonly toPick = computed(() => {
    const list = this.lists().find(({ id }) => id === this.formList()) ?? this.lists()[0];
    return labelsToPick(list, this.entries() ?? []);
  });
  private readonly budget = signal<MonthBudget | null>(null);
  protected readonly problem = signal<UiProblem | null>(null);
  protected readonly addProblem = signal<string | null>(null);
  protected readonly dialogProblem = signal<UiProblem | null>(null);
  protected readonly selected = signal<ShoppingEntry | null>(null);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly announcement = signal('');
  /** Empieza en la lista que se estaba viendo o, si no, en la principal. */
  protected readonly filter = linkedSignal<ShoppingFilter>(() => {
    const before = readPosition<string>(POSITION);
    const known = this.ownLists().some(({ code }) => code === before);
    return { ...ALL, list: known ? before! : this.usual() };
  });
  /** Hacia dónde se pasa la página, para que entre por ese lado. */
  protected readonly turning = signal<'next' | 'previous' | null>(null);
  /** La lista que se está cambiando; `null`: una nueva. `undefined`: el diálogo está cerrado. */
  protected readonly listInForm = signal<SpaceList | null | undefined>(undefined);
  protected readonly maxLists = MAX_LISTS;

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
  /** Las etiquetas que se usan en la lista, con cuántas cosas lleva cada una. */
  protected readonly labels = computed(() => {
    const { list, later } = this.filter();
    return labelsUsed(
      (this.entries() ?? []).filter((entry) => entry.list === list && entry.later === later),
    );
  });
  protected readonly lists = computed(() =>
    this.ownLists().map((list) => {
      const entries = (this.entries() ?? []).filter((entry) => entry.list === list.code);
      const later = entries.filter((entry) => entry.later).length;
      return { ...listInfo(list, this.space().kind), now: entries.length - later, later };
    }),
  );
  protected readonly index = computed(() =>
    Math.max(
      0,
      this.lists().findIndex(({ id }) => id === this.filter().list),
    ),
  );
  protected readonly info = computed(() => this.lists()[this.index()]);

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
            this.api.lists(id),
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
      .subscribe(([entries, lists, facets, budget]) => {
        this.problem.set(null);
        this.receivedLists.set(lists);
        this.received.set(entries);
        this.facets.set(facets);
        this.budget.set(budget);
      });

    // Al irse no se pierde el último precio.
    inject(DestroyRef).onDestroy(() => [...this.saving.keys()].forEach((id) => this.savePrice(id)));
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

  protected openList(list: string): void {
    const index = this.lists().findIndex(({ id }) => id === list);
    if (index === this.index()) return;
    this.turning.set(index > this.index() ? 'next' : 'previous');
    this.addProblem.set(null);
    this.change({ list, location: null, category: '' });
    writePosition(POSITION, list);
  }

  /** La siguiente o la anterior, como al pasar la página de un cuaderno. */
  protected turn(by: 1 | -1): void {
    const next = this.lists()[this.index() + by];
    if (next) this.openList(next.id);
  }

  /** Volver a tocar la etiqueta elegida las muestra todas. */
  protected pickLabel(name: string): void {
    this.change({ category: this.filter().category === name ? '' : name });
  }

  // --- Las listas ---
  protected openListForm(create: boolean): void {
    this.listInForm.set(create ? null : this.ownLists()[this.index()]);
    this.listDialog().open();
  }

  protected listSaved(list: SpaceList | null): void {
    this.listDialog().close();
    writePosition(POSITION, list?.code ?? this.usual());
    this.announcement.set(list ? `${list.name}: guardada` : 'Lista eliminada');
    this.reload();
  }

  // --- Elegir lo de hoy ---
  protected isChosen({ id }: ShoppingEntry): boolean {
    return this.chosenIds().includes(id);
  }

  protected choose({ id }: ShoppingEntry): void {
    const chosen = this.chosen().map((entry) => entry.id);
    this.keepChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  }

  protected keepChosen(ids: string[]): void {
    this.chosenIds.set(ids);
    this.trips.keepChosen(this.spaceId(), ids);
  }

  /** Una sola se compra con sus detalles; varias, a lo que pone la lista. */
  protected buyChosen(): void {
    const chosen = this.chosen();
    if (chosen.length === 1) {
      this.startPurchase(chosen[0]);
      return;
    }
    this.trips.buy(this.spaceId(), chosen);
    this.keepChosen([]);
    this.announcement.set(`${chosen.length} cosas compradas`);
    void this.sendBought();
  }

  // --- Precio ---
  /** Un euro más o menos por unidad, kilo o litro. Por debajo de cero deja de tener precio. */
  protected stepPrice(entry: ShoppingEntry, by: 1 | -1): void {
    // Lo último, no lo que se pintó: se puede tocar más deprisa.
    const now = entry.id in this.drafts() ? this.drafts()[entry.id] : entry.price;
    const price = Math.round(((now ?? 0) + by) * 100) / 100;
    this.drafts.update((drafts) => ({ ...drafts, [entry.id]: price > 0 ? price : null }));
    clearTimeout(this.saving.get(entry.id));
    this.saving.set(
      entry.id,
      setTimeout(() => this.savePrice(entry.id), PRICE_MS),
    );
  }

  private savePrice(id: string): void {
    clearTimeout(this.saving.get(id));
    this.saving.delete(id);
    const entry = this.received()?.find((other) => other.id === id);
    if (!entry || !(id in this.drafts())) return;
    const price = this.drafts()[id];
    this.api.update(entry, repriced(entry, price)).subscribe({
      next: (saved) => {
        this.received.update((all) => all && all.map((other) => (other.id === id ? saved : other)));
        // Si se ha seguido tocando mientras se guardaba, manda lo último.
        if (this.drafts()[id] === price) this.forgetDraft(id);
        else this.savePrice(id);
        this.announcement.set(`${saved.name}: precio guardado`);
      },
      error: (err) => {
        // Otra persona lo cambió o lo compró: se vuelve a leer lo que hay.
        this.forgetDraft(id);
        this.storeNotice.set(`${entry.name}: ${toUiProblem(err).message}`);
        this.reload();
      },
    });
  }

  private forgetDraft(id: string): void {
    this.drafts.update(({ [id]: _, ...others }) => others);
  }

  private withDraft(entry: ShoppingEntry): ShoppingEntry {
    const price = this.drafts()[entry.id];
    return price === undefined
      ? entry
      : { ...entry, price, estimate: costOf(price, entry.quantity, entry.unit) };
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
    const list = this.lists().find(({ id }) => id === entry.list)?.name;
    return `«${entry.name}» ya está en ${list}${future}.`;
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
