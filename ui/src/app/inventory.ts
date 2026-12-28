import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, debounceTime, map, of, Subject, switchMap } from 'rxjs';
import { categoriesToPick, groupByCategory } from './categories';
import { contextOf } from './context';
import { Dialog } from './dialog';
import { expiryLabel, isExpiring } from './expiry';
import { Icon } from './icon';
import { ItemDetail } from './item-detail';
import { ItemArt } from './item-art';
import { ItemPhoto } from './item-photo';
import { ItemForm } from './item-form';
import { Item, ItemInput, ItemQuery, ItemsApi, NO_FACETS, PageOf } from './items.api';
import { pictogramFor } from './pictogram';
import { toUiProblem, UiProblem } from './problem';
import { ReceiptScan } from './receipt-scan';
import { ShoppingApi } from './shopping.api';
import { CustomField, Space } from './spaces.api';
import { costOf, formatQuantity } from './units';

const EMPTY_QUERY: ItemQuery = {
  q: '',
  category: '',
  location: '',
  unplaced: false,
  low: false,
  expiring: false,
  page: 0,
  size: 24,
};

/** Valor del filtro para lo que no tiene lugar; ningún lugar puede llamarse así, porque se recortan los espacios. */
const NO_PLACE = ' ';

/** Los objetos de un espacio: buscar, filtrar, sumar o restar unidades, y alta, edición y borrado. */
@Component({
  selector: 'ht-inventory',
  imports: [CurrencyPipe, Dialog, Icon, ItemArt, ItemDetail, ItemForm, ItemPhoto, ReceiptScan],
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

  private readonly api = inject(ItemsApi);
  private readonly shopping = inject(ShoppingApi);
  private readonly detailDialog = viewChild.required<Dialog>('detailDialog');
  private readonly formDialog = viewChild.required<Dialog>('formDialog');
  private readonly deleteDialog = viewChild.required<Dialog>('deleteDialog');
  private readonly form = viewChild.required(ItemForm);

  private readonly spaceId = computed(() => this.space().id);
  private readonly refresh = signal(0);
  private readonly typed$ = new Subject<string>();

  protected readonly query = signal(EMPTY_QUERY);
  protected readonly facets = signal(NO_FACETS);
  protected readonly context = computed(() => contextOf(this.space().kind));
  protected readonly categories = computed(() =>
    categoriesToPick(this.facets().categories, this.space().kind),
  );
  protected readonly page = signal<PageOf<Item> | null>(null);
  protected readonly problem = signal<UiProblem | null>(null);
  protected readonly selected = signal<Item | null>(null);
  /** Qué pasó al añadir a la lista lo que se está viendo. */
  protected readonly listed = signal<string | null>(null);
  protected readonly noPlace = NO_PLACE;
  protected readonly quantity = formatQuantity;
  protected readonly pictogram = pictogramFor;
  protected readonly expiryLabel = expiryLabel;
  protected readonly editing = signal<Item | null>(null);
  protected readonly scanning = signal(false);
  protected readonly busy = signal(false);
  protected readonly dialogProblem = signal<UiProblem | null>(null);
  protected readonly announcement = signal('');
  protected readonly filtered = computed(() => {
    const { q, category, location, unplaced, low, expiring } = this.query();
    return !!(q || category || location || unplaced || low || expiring);
  });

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
      .subscribe((facets) => this.facets.set(facets));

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

  protected filterPlace(value: string): void {
    this.filter({ location: value.trim(), unplaced: value === NO_PLACE });
  }

  protected clearFilters(search: HTMLInputElement): void {
    search.value = '';
    this.query.set(EMPTY_QUERY);
  }

  protected goTo(page: number): void {
    this.query.update((query) => ({ ...query, page }));
  }

  protected reload(): void {
    this.refresh.update((n) => n + 1);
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

  /** Los gramos y mililitros van de 100 en 100, sin bajar de cero. */
  protected step(item: Item, direction: 1 | -1): void {
    const size = item.unit === 'UNIT' ? 1 : 100;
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
    this.form().load(item);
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

/** Lo que vale lo que hay de un objeto. */
const worth = (item: Item): number => costOf(item.price, item.quantity, item.unit) ?? 0;

const isUnpriced = (item: Item): boolean => item.price === null && item.quantity > 0;
