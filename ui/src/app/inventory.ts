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
import { Dialog } from './dialog';
import { ItemDetail } from './item-detail';
import { ItemForm } from './item-form';
import { Facets, Item, ItemInput, ItemQuery, ItemsApi, PageOf } from './items.api';
import { toUiProblem, UiProblem } from './problem';
import { CustomField, Space } from './spaces.api';

const EMPTY_QUERY: ItemQuery = { q: '', category: '', location: '', low: false, page: 0, size: 24 };
const NO_FACETS: Facets = { categories: [], locations: [], lowCount: 0 };

/** Los objetos de un espacio: buscar, filtrar, sumar o restar unidades, y alta, edición y borrado. */
@Component({
  selector: 'ht-inventory',
  imports: [Dialog, ItemDetail, ItemForm],
  templateUrl: './inventory.html',
  styleUrl: './inventory.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Inventory {
  readonly space = input.required<Space>();
  readonly fields = input.required<CustomField[]>();
  /** Objeto que hay que enseñar al llegar desde un enlace. */
  readonly linked = input<Item | null>(null);
  readonly linkShown = output<void>();

  private readonly api = inject(ItemsApi);
  private readonly detailDialog = viewChild.required<Dialog>('detailDialog');
  private readonly formDialog = viewChild.required<Dialog>('formDialog');
  private readonly deleteDialog = viewChild.required<Dialog>('deleteDialog');
  private readonly form = viewChild.required(ItemForm);

  private readonly spaceId = computed(() => this.space().id);
  private readonly refresh = signal(0);
  private readonly typed$ = new Subject<string>();

  protected readonly query = signal(EMPTY_QUERY);
  protected readonly facets = signal(NO_FACETS);
  protected readonly page = signal<PageOf<Item> | null>(null);
  protected readonly problem = signal<UiProblem | null>(null);
  protected readonly selected = signal<Item | null>(null);
  protected readonly editing = signal<Item | null>(null);
  protected readonly busy = signal(false);
  protected readonly dialogProblem = signal<UiProblem | null>(null);
  protected readonly announcement = signal('');
  protected readonly filtered = computed(() => {
    const { q, category, location, low } = this.query();
    return !!(q || category || location || low);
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
    this.detailDialog().open();
  }

  protected adjust(item: Item, delta: number): void {
    this.api.adjustQuantity(item, delta).subscribe({
      next: (saved) => {
        this.page.update(
          (page) =>
            page && { ...page, items: page.items.map((i) => (i.id === saved.id ? saved : i)) },
        );
        this.announcement.set(`${saved.name}: ${saved.quantity}`);
        if (saved.low !== item.low) {
          this.facets.update((f) => ({ ...f, lowCount: f.lowCount + (saved.low ? 1 : -1) }));
        }
      },
      error: (err) => {
        // Otra persona lo cambió o lo borró: se vuelve a leer lo que hay.
        this.announcement.set(toUiProblem(err).message);
        this.reload();
      },
    });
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
