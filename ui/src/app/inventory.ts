import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  catchError,
  combineLatest,
  debounceTime,
  forkJoin,
  map,
  of,
  Subject,
  switchMap,
} from 'rxjs';
import { BudgetApi, MonthBudget } from './budget.api';
import { categoriesToPick, groupByCategory, labelsOf } from './categories';
import { contextOf } from './context';
import { Dialog } from './dialog';
import { expiryLabel, isExpiring } from './expiry';
import { Icon } from './icon';
import { ItemDetail } from './item-detail';
import { ItemArt } from './item-art';
import { ItemPhoto } from './item-photo';
import { ItemForm } from './item-form';
import { ItemDrag, Point } from './item-drag';
import {
  EVERYTHING,
  Item,
  ItemInput,
  ItemQuery,
  ItemsApi,
  NO_FACETS,
  PageOf,
  Where,
} from './items.api';
import { MoveDock } from './move-dock';
import { NewMonth } from './new-month';
import { pictogramFor } from './pictogram';
import { PlaceBoxes } from './place-boxes';
import { PlaceForm } from './place-form';
import { PlaceRemoval } from './place-removal';
import { toUiProblem, UiProblem } from './problem';
import { ReceiptScan } from './receipt-scan';
import { Box, boxesOf, countLabel, Section } from './shelves';
import { ShoppingApi } from './shopping.api';
import { CustomField, Place, Space, SpacesApi } from './spaces.api';
import { readPosition, writePosition } from './stored';
import { costOf, formatQuantity, stepSize } from './units';
import { WeeklyCheck } from './weekly-check';

/** La clave del sitio en el que se estaba. */
const POSITION = 'almacen.objetos';

interface Position {
  space: string;
  query: ItemQuery;
  together: boolean;
}

/** Lo que se puede deshacer se ofrece durante este tiempo. */
const UNDO_MS = 8000;

/** Los objetos de un espacio, en cajas: abrir un lugar, buscar, mover, sumar o restar unidades, y alta, edición y borrado. */
@Component({
  selector: 'ht-inventory',
  imports: [
    CurrencyPipe,
    Dialog,
    Icon,
    ItemArt,
    ItemDetail,
    ItemDrag,
    ItemForm,
    ItemPhoto,
    MoveDock,
    NewMonth,
    PlaceBoxes,
    PlaceForm,
    PlaceRemoval,
    ReceiptScan,
    WeeklyCheck,
  ],
  templateUrl: './inventory.html',
  styleUrl: './inventory.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.business]': "space().kind === 'BUSINESS'" },
})
export class Inventory {
  readonly space = input.required<Space>();
  readonly fields = input.required<CustomField[]>();
  /** Objeto que hay que enseñar al llegar desde un enlace. */
  readonly linked = input<Item | null>(null);
  readonly linkShown = output<void>();
  /** Se llega desde la campana: abre el repaso de la semana. */
  readonly checkAsked = input(false);
  readonly checkShown = output<void>();

  /** Quiere cambiar el presupuesto del mes. */
  readonly budgetAsked = output<void>();

  private readonly api = inject(ItemsApi);
  private readonly shopping = inject(ShoppingApi);
  private readonly spaces = inject(SpacesApi);
  private readonly budgetApi = inject(BudgetApi);
  private readonly detailDialog = viewChild.required<Dialog>('detailDialog');
  private readonly formDialog = viewChild.required<Dialog>('formDialog');
  private readonly placeDialog = viewChild.required<Dialog>('placeDialog');
  private readonly removalDialog = viewChild.required<Dialog>('removalDialog');
  private readonly deleteDialog = viewChild.required<Dialog>('deleteDialog');
  private readonly form = viewChild.required(ItemForm);
  private readonly dock = viewChild(MoveDock);
  private readonly weekly = viewChild(WeeklyCheck);

  private readonly spaceId = computed(() => this.space().id);
  private readonly refresh = signal(0);
  private readonly typed$ = new Subject<string>();

  protected readonly query = signal(EVERYTHING);
  protected readonly facets = signal(NO_FACETS);
  /** Ya se sabe qué hay: antes no se enseña un almacén vacío. */
  protected readonly arrived = signal(false);
  protected readonly context = computed(() => contextOf(this.space().kind));
  protected readonly places = signal<Place[]>([]);
  protected readonly budget = signal<MonthBudget | null>(null);
  protected readonly categories = computed(() =>
    categoriesToPick(labelsOf(this.facets()), this.space().kind),
  );
  /** Para filtrar solo sirven las que lleva algún objeto, no las de las listas de compras. */
  protected readonly labels = computed(() => {
    const { shelves, tags } = this.facets();
    const categories = [...new Set(shelves.flatMap(({ category }) => category ?? []))];
    return labelsOf({ categories, tags });
  });
  protected readonly page = signal<PageOf<Item> | null>(null);
  protected readonly problem = signal<UiProblem | null>(null);
  protected readonly selected = signal<Item | null>(null);
  /** Qué pasó al añadir a la lista lo que se está viendo. */
  protected readonly listed = signal<string | null>(null);
  protected readonly quantity = formatQuantity;
  protected readonly pictogram = pictogramFor;
  protected readonly expiryLabel = expiryLabel;
  protected readonly editing = signal<Item | null>(null);
  protected readonly scanning = signal(false);
  protected readonly busy = signal(false);
  protected readonly dialogProblem = signal<UiProblem | null>(null);
  protected readonly announcement = signal('');
  protected readonly countLabel = countLabel;

  // --- Cajas ---
  protected readonly boxes = computed(() =>
    boxesOf(this.facets(), this.places(), this.budget()?.shares),
  );
  protected readonly owner = computed(() => this.space().role === 'OWNER');
  /** El que se está cambiando; `null`: uno nuevo. `undefined`: el diálogo está cerrado. */
  protected readonly placeInForm = signal<Place | null | undefined>(undefined);
  protected readonly removing = signal<Box | null>(null);
  /** La caja que se está viendo, si se ha entrado en una. */
  protected readonly box = computed<Box | null>(() => {
    const { location, unplaced } = this.query();
    if (!location && !unplaced) return null;
    const name = location || null;
    return this.boxes().find((box) => box.name === name) ?? emptyBox(name);
  });
  /** Se ha pedido ver todo seguido, sin cajas. */
  protected readonly together = signal(false);
  protected readonly filtered = computed(() => {
    const { q, category, uncategorized, low, expiring } = this.query();
    return !!(q || category || uncategorized || low || expiring);
  });
  protected readonly showsBoxes = computed(
    () => !this.box() && !this.filtered() && !this.together(),
  );
  /** Dónde está quien mira: ahí se propone guardar lo que añada o escanee. */
  protected readonly here = computed<Where>(() => ({
    location: this.query().location || null,
    category: this.query().category || null,
  }));

  // --- Arrastrar y repasar ---
  protected readonly dragged = signal<Item | null>(null);
  /** Lo último que se movió y dónde estaba. */
  protected readonly moved = signal<{ item: Item; from: Where } | null>(null);
  private forgetMove: ReturnType<typeof setTimeout> | undefined;
  protected readonly checks = signal<Item[] | null>(null);

  /** Cada categoría aparte. Por fecha de caducidad van todos seguidos: ahí manda la urgencia. */
  protected readonly groups = computed(() => {
    const items = this.page()?.items ?? [];
    return this.query().expiring ? [{ category: null, items }] : groupByCategory(items);
  });

  constructor() {
    this.typed$
      .pipe(debounceTime(250), takeUntilDestroyed())
      .subscribe((q) => this.filter({ q: q.trim() }));

    const changes$ = combineLatest([toObservable(this.spaceId), toObservable(this.refresh)]);
    combineLatest([changes$, toObservable(this.query)])
      .pipe(
        // Al cambiar de espacio cambian a la vez el id y los filtros: basta con una petición.
        debounceTime(0),
        switchMap(([[spaceId], query]) =>
          this.api.search(spaceId, query).pipe(
            map((page) => ({ page, problem: null })),
            catchError((err) => of({ page: null, problem: toUiProblem(err) })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ page, problem }) => {
        this.problem.set(problem);
        this.page.set(page);
        if (page) {
          this.announcement.set(
            `${page.totalItems} ${page.totalItems === 1 ? 'objeto' : 'objetos'}`,
          );
          if (page.items.length === 0 && page.page > 0) {
            // Se borró lo último que quedaba en esta página.
            this.goTo(Math.max(0, page.totalPages - 1));
          }
        }
      });

    changes$
      .pipe(
        switchMap(([spaceId]) => this.api.facets(spaceId).pipe(catchError(() => of(NO_FACETS)))),
        takeUntilDestroyed(),
      )
      .subscribe((facets) => {
        this.facets.set(facets);
        this.arrived.set(true);
      });

    // Los dibujos de los lugares y su dinero: si no llegan, las cajas se ven igual.
    changes$
      .pipe(
        switchMap(([spaceId]) =>
          forkJoin([
            this.spaces.places(spaceId).pipe(catchError(() => of([]))),
            this.budgetApi.month(spaceId).pipe(catchError(() => of(null))),
          ]),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(([places, budget]) => {
        this.places.set(places);
        this.budget.set(budget);
      });

    toObservable(this.spaceId)
      .pipe(
        // Quien aún tenga un servidor sin repaso no se queda sin inventario.
        switchMap((spaceId) => this.api.checks(spaceId).pipe(catchError(() => of([])))),
        takeUntilDestroyed(),
      )
      .subscribe((checks) => this.checks.set(checks));

    let restored = false;
    effect(() => {
      const space = this.spaceId();
      if (!restored) {
        restored = true;
        const before = readPosition<Position>(POSITION);
        if (before?.space === space) {
          this.query.set({ ...EVERYTHING, ...before.query });
          this.together.set(before.together);
        }
      }
      writePosition(POSITION, { space, query: this.query(), together: this.together() });
    });

    effect(() => {
      const weekly = this.weekly();
      if (this.checkAsked() && weekly && this.checks()) {
        weekly.open();
        this.checkShown.emit();
      }
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.forgetMove));

    effect(() => {
      const item = this.linked();
      if (item && item.spaceId === this.spaceId()) {
        this.open(item);
        this.linkShown.emit();
      }
    });
  }

  // --- Buscar y filtrar ---
  protected onType(text: string): void {
    this.typed$.next(text);
  }

  protected filter(change: Partial<ItemQuery>): void {
    this.query.update((query) => ({ ...query, ...change, page: 0 }));
  }

  protected enter(box: Box, search: HTMLInputElement): void {
    this.show({ location: box.name ?? '', unplaced: box.name === null }, search);
  }

  /** Volver a tocar la sección elegida las muestra todas. */
  protected pickSection(section: Section | null): void {
    const again = section && this.isPicked(section);
    this.filter({
      category: again ? '' : (section?.name ?? ''),
      uncategorized: !again && section?.name === null,
    });
  }

  protected isPicked({ name }: Section): boolean {
    const { category, uncategorized } = this.query();
    return name === null ? uncategorized : category === name;
  }

  protected leaveBox(search: HTMLInputElement): void {
    this.together.set(false);
    this.show({}, search);
  }

  /** Quita los filtros, sin salir de la caja. */
  protected clearFilters(search: HTMLInputElement): void {
    const { location, unplaced } = this.query();
    this.show({ location, unplaced }, search);
  }

  private show(where: Partial<ItemQuery>, search: HTMLInputElement): void {
    search.value = '';
    // Lo de antes no se ve ni un instante en la caja nueva.
    this.page.set(null);
    this.query.set({ ...EVERYTHING, ...where });
  }

  protected goTo(page: number): void {
    this.query.update((query) => ({ ...query, page }));
  }

  protected reload(): void {
    this.refresh.update((n) => n + 1);
  }

  /** Volver a tocar la etiqueta elegida quita el filtro. */
  protected pickLabel(label: string): void {
    this.filter({ category: this.query().category === label ? '' : label, uncategorized: false });
  }

  // --- Lugares ---
  protected openPlace(place: Place | null): void {
    this.placeInForm.set(place);
    this.placeDialog().open();
  }

  protected placeSaved(place: Place): void {
    this.placeDialog().close();
    this.announcement.set(`${place.name}: guardado`);
    this.reload();
  }

  protected askRemoval(box: Box): void {
    this.removing.set(box);
    this.removalDialog().open();
  }

  protected placeRemoved(name: string): void {
    this.removalDialog().close();
    this.announcement.set(`${name}: eliminado`);
    this.reload();
  }

  // --- Ficha y cantidad ---
  protected open(item: Item): void {
    this.selected.set(item);
    this.listed.set(null);
    this.detailDialog().open();
  }

  /** Lo añade a la lista de compras con los datos que ya tiene. */
  protected addToList(item: Item): void {
    this.shopping.add(this.spaceId(), { name: item.name }).subscribe({
      next: () => this.listed.set('Añadido a la lista de compras.'),
      error: (err) => this.listed.set(toUiProblem(err).message),
    });
  }

  // --- Mover ---
  protected drag(item: Item, point: Point): void {
    this.dragged.set(item);
    this.moved.set(null);
    // La primera vez, el sitio donde soltar aparece justo después.
    setTimeout(() => this.dock()?.move(point));
  }

  protected drop(item: Item, point: Point | null): void {
    if (point) this.dock()?.move(point);
    const target = point && this.dock()?.target();
    this.dragged.set(null);
    if (target) this.move(item, target, true);
  }

  protected undoMove({ item, from }: { item: Item; from: Where }): void {
    this.moved.set(null);
    this.move(item, from, false);
  }

  private move(item: Item, where: Where, undoable: boolean): void {
    clearTimeout(this.forgetMove);
    this.api.move(item, where).subscribe({
      next: (saved) => {
        this.announcement.set(`${saved.name}: ahora en ${whereLabel(saved)}`);
        if (undoable) {
          this.moved.set({ item: saved, from: item });
          this.forgetMove = setTimeout(() => this.moved.set(null), UNDO_MS);
        }
        this.reload();
      },
      error: (err) => {
        // Otra persona lo cambió o lo borró: se vuelve a leer lo que hay.
        this.announcement.set(toUiProblem(err).message);
        this.reload();
      },
    });
  }

  protected readonly whereLabel = whereLabel;

  protected checked(answered: boolean): void {
    if (answered) {
      this.api
        .checks(this.spaceId())
        .pipe(catchError(() => of([])))
        .subscribe((checks) => this.checks.set(checks));
      this.reload();
    }
  }

  /** Los gramos y mililitros van de 100 en 100, sin bajar de cero. */
  protected step(item: Item, direction: 1 | -1): void {
    const size = stepSize(item.unit);
    this.adjust(item, direction === 1 ? size : -Math.min(size, item.quantity));
  }

  private adjust(item: Item, delta: number): void {
    this.api.adjustQuantity(item, delta).subscribe({
      next: (saved) => {
        this.replace(saved);
        this.announcement.set(`${saved.name}: ${formatQuantity(saved.quantity, saved.unit)}`);
        this.facets.update((f) => ({
          ...f,
          lowCount: f.lowCount + Number(saved.low) - Number(item.low),
          expiringCount: f.expiringCount + Number(isExpiring(saved)) - Number(isExpiring(item)),
          stockValue: f.stockValue + worth(saved) - worth(item),
          unpricedCount: f.unpricedCount + Number(isUnpriced(saved)) - Number(isUnpriced(item)),
        }));
      },
      error: (err) => {
        // Otra persona lo cambió o lo borró: se vuelve a leer lo que hay.
        this.announcement.set(toUiProblem(err).message);
        this.reload();
      },
    });
  }

  protected photographed(saved: Item): void {
    this.replace(saved);
    // Se pudo abrir otra ficha mientras se guardaba.
    if (this.selected()?.id === saved.id) this.selected.set(saved);
    this.announcement.set(`${saved.name}: ${saved.photo ? 'foto guardada' : 'sin foto'}`);
  }

  private replace(saved: Item): void {
    this.page.update(
      (page) => page && { ...page, items: page.items.map((i) => (i.id === saved.id ? saved : i)) },
    );
  }

  // --- Alta y edición ---
  protected startForm(item: Item | null): void {
    this.detailDialog().close();
    this.editing.set(item);
    this.dialogProblem.set(null);
    this.form().load(item, item ?? this.here());
    this.formDialog().open();
  }

  protected save(input: ItemInput): void {
    const item = this.editing();
    const request$ = item ? this.api.update(item, input) : this.api.create(this.spaceId(), input);
    this.busy.set(true);
    this.dialogProblem.set(null);
    request$.subscribe({
      next: (saved) => this.finish(this.formDialog(), `${saved.name}: guardado`),
      error: (err) => this.fail(err),
    });
  }

  // --- Borrado ---
  protected askDelete(): void {
    this.detailDialog().close();
    this.dialogProblem.set(null);
    this.deleteDialog().open();
  }

  protected confirmDelete(item: Item): void {
    this.busy.set(true);
    this.api.delete(item).subscribe({
      next: () => this.finish(this.deleteDialog(), `${item.name}: borrado`),
      error: (err) => this.fail(err),
    });
  }

  private finish(dialog: Dialog, message: string): void {
    this.busy.set(false);
    dialog.close();
    this.announcement.set(message);
    this.reload();
  }

  private fail(error: unknown): void {
    this.busy.set(false);
    this.dialogProblem.set(toUiProblem(error));
  }
}

const emptyBox = (name: string | null): Box => ({
  name,
  items: 0,
  sections: [],
  place: null,
  share: null,
});

const whereLabel = ({ location, category }: Where): string =>
  [location ?? 'Sin colocar', category ?? 'Sin categoría'].join(' · ');

/** Lo que vale lo que hay de un objeto. */
const worth = (item: Item): number => costOf(item.price, item.quantity, item.unit) ?? 0;

const isUnpriced = (item: Item): boolean => item.price === null && item.quantity > 0;
