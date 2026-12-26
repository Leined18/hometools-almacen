import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, of, switchMap } from 'rxjs';
import { Budget } from './budget';
import { initialHash, itemIdFromHash } from './deep-link';
import { Dialog } from './dialog';
import { Inventory } from './inventory';
import { Item, ItemsApi } from './items.api';
import { Purchases } from './purchases';
import { Shopping } from './shopping';
import { SpaceSettings } from './space-settings';
import { SpaceStart } from './space-start';
import { CustomField, SpacesApi } from './spaces.api';
import { SpacesStore } from './spaces.store';

type View = 'items' | 'shopping' | 'purchases' | 'budget';

/** Une las piezas con sesión iniciada: elegir espacio, sus ajustes, su inventario, sus compras, su presupuesto y los enlaces directos. */
@Component({
  selector: 'ht-almacen',
  imports: [Budget, Dialog, Inventory, Purchases, Shopping, SpaceSettings, SpaceStart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (linkError()) {
      <p class="alert alert-error" role="alert">
        El objeto del enlace ya no existe o no tienes acceso.
      </p>
    }
    @switch (store.state()) {
      @case ('loading') {
        <div class="placeholder" role="status">
          <span class="spinner" aria-hidden="true"></span>
          Abriendo tu almacén…
        </div>
      }
      @case ('error') {
        <div class="placeholder" role="alert">
          <p>{{ store.problem()?.message }}</p>
          <button type="button" class="button button-primary" (click)="store.load()">
            Reintentar
          </button>
        </div>
      }
      @default {
        @if (store.current(); as space) {
          <div class="space-bar">
            <select
              class="space-select"
              aria-label="Espacio"
              (change)="store.select($any($event.target).value)"
            >
              @for (s of store.spaces(); track s.id) {
                <option [value]="s.id" [selected]="s.id === space.id">{{ s.name }}</option>
              }
            </select>
            <button type="button" class="button button-ghost" (click)="openSettings(settings)">
              Personas y ajustes
            </button>
            <button type="button" class="button button-ghost" (click)="another.open()">
              Otro espacio
            </button>
          </div>

          <nav class="tabs views" aria-label="Secciones del almacén">
            @for (option of views; track option.id) {
              <button
                type="button"
                class="tab"
                [attr.aria-pressed]="view() === option.id"
                (click)="view.set(option.id)"
              >
                {{ option.name }}<span class="tab-more">{{ option.more }}</span>
              </button>
            }
          </nav>

          <!-- Una vista nueva por espacio: ni filtros ni fichas pasan de uno a otro. Tampoco si cambian los lugares. -->
          @for (key of [space.id + placesVersion()]; track key) {
            @switch (view()) {
              @case ('items') {
                <ht-inventory
                  [space]="space"
                  [fields]="fields()"
                  [linked]="linked()"
                  (linkShown)="linked.set(null)"
                />
              }
              @case ('shopping') {
                <ht-shopping [space]="space" />
              }
              @case ('purchases') {
                <ht-purchases [space]="space" />
              }
              @case ('budget') {
                <!-- Se descarga al abrirlo: la app arranca antes. -->
                @defer (on immediate) {
                  <ht-budget [space]="space" />
                } @loading {
                  <div class="placeholder" role="status">
                    <span class="spinner" aria-hidden="true"></span>
                    Abriendo el presupuesto…
                  </div>
                } @error {
                  <p class="alert alert-error" role="alert">
                    No se pudo abrir el presupuesto. Recarga la página.
                  </p>
                }
              }
            }
          }

          <!-- El contenido se crea al abrir: así las personas del espacio están al día. -->
          <ht-dialog #settings [heading]="space.name" (closed)="settingsOpen.set(false)">
            @if (settingsOpen()) {
              <ht-space-settings
                [space]="space"
                [fields]="fields()"
                (fieldsChanged)="reloadFields()"
                (placesChanged)="placesChanged()"
                (removed)="settings.close()"
              />
            }
          </ht-dialog>
          <ht-dialog #another size="narrow" heading="Otro espacio">
            <ht-space-start (done)="another.close()" />
          </ht-dialog>
        } @else {
          <section class="start" aria-labelledby="start-title">
            <h2 id="start-title">¿Qué almacén quieres ordenar?</h2>
            <p>
              Un espacio es el almacén de una casa o de una empresa. Solo lo ven las personas que
              invites.
            </p>
            <ht-space-start />
          </section>
        }
      }
    }
  `,
})
export class Almacen {
  protected readonly store = inject(SpacesStore);
  private readonly spacesApi = inject(SpacesApi);
  private readonly itemsApi = inject(ItemsApi);

  private readonly spaceId = computed(() => this.store.current()?.id ?? null);
  private readonly fieldsRefresh = signal(0);
  protected readonly fields = signal<CustomField[]>([]);
  protected readonly linked = signal<Item | null>(null);
  protected readonly linkError = signal(false);
  protected readonly views: { id: View; name: string; more?: string }[] = [
    { id: 'items', name: 'Objetos' },
    { id: 'shopping', name: 'Lista', more: ' de compras' },
    { id: 'purchases', name: 'Comprado' },
    { id: 'budget', name: 'Presupuesto' },
  ];
  protected readonly view = signal<View>('items');
  protected readonly placesVersion = signal(0);
  protected readonly settingsOpen = signal(false);

  constructor() {
    this.store.load();

    combineLatest([toObservable(this.spaceId), toObservable(this.fieldsRefresh)])
      .pipe(
        switchMap(([id]) =>
          id ? this.spacesApi.fields(id).pipe(catchError(() => of([]))) : of([]),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((fields) => this.fields.set(fields));

    this.openLink(initialHash);
    const onHashChange = () => this.openLink(location.hash);
    window.addEventListener('hashchange', onHashChange);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('hashchange', onHashChange));
  }

  protected openSettings(dialog: Dialog): void {
    this.settingsOpen.set(true);
    dialog.open();
  }

  protected placesChanged(): void {
    this.placesVersion.update((n) => n + 1);
  }

  protected reloadFields(): void {
    this.fieldsRefresh.update((n) => n + 1);
  }

  private openLink(hash: string): void {
    const id = itemIdFromHash(hash);
    if (!id) {
      return;
    }
    this.linkError.set(false);
    this.itemsApi.get(id).subscribe({
      next: (item) => {
        this.store.select(item.spaceId);
        this.view.set('items');
        this.linked.set(item);
      },
      error: () => this.linkError.set(true),
    });
  }
}
