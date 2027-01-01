import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, of, switchMap } from 'rxjs';
import { Budget } from './budget';
import { contextOf } from './context';
import { checkedSpaceFromHash, initialHash, itemIdFromHash } from './deep-link';
import { Cover } from './cover';
import { Dialog } from './dialog';
import { Icon, IconName } from './icon';
import { Inventory } from './inventory';
import { Item, ItemsApi } from './items.api';
import { Purchases } from './purchases';
import { ReceivedInvitations } from './received-invitations';
import { Shopping } from './shopping';
import { SpaceDelete } from './space-delete';
import { SpaceGallery } from './space-gallery';
import { SpaceSettings } from './space-settings';
import { SpaceStart } from './space-start';
import { CustomField, Space, SpacesApi } from './spaces.api';
import { SpacesStore } from './spaces.store';
import { readPosition, writePosition } from './stored';

/** La clave de la sección en la que se estaba. */
const VIEW = 'almacen.seccion';

type View = 'items' | 'shopping' | 'purchases' | 'budget';

/** Une las piezas con sesión iniciada: elegir espacio, sus ajustes, su inventario, sus compras, su presupuesto y los enlaces directos. */
@Component({
  selector: 'ht-almacen',
  imports: [
    Budget,
    Cover,
    Dialog,
    Icon,
    Inventory,
    Purchases,
    ReceivedInvitations,
    Shopping,
    SpaceDelete,
    SpaceGallery,
    SpaceSettings,
    SpaceStart,
  ],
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
        <ht-received-invitations (accepted)="store.put($event)" />
        @if (store.current(); as space) {
          <section class="hero" aria-labelledby="space-name">
            <ht-cover class="hero-scene" [kind]="space.kind" />
            <div class="hero-text">
              <h2 id="space-name">{{ space.name }}</h2>
              <p>
                {{ contextOf(space.kind).name }} ·
                {{ space.role === 'OWNER' ? 'Eres propietario' : 'Eres miembro' }}
              </p>
            </div>
            <div class="hero-actions">
              <button type="button" class="button button-glass" (click)="gallery.open()">
                <ht-icon name="spaces" /> Mis espacios
              </button>
              <button type="button" class="button button-glass" (click)="openSettings(settings)">
                <ht-icon name="people" />
                <span><span class="hero-more">Personas y </span>ajustes</span>
              </button>
            </div>
          </section>

          <nav class="views" aria-label="Secciones del almacén">
            @for (option of views(); track option.id) {
              <button
                type="button"
                class="view"
                [attr.aria-pressed]="view() === option.id"
                (click)="view.set(option.id)"
              >
                <ht-icon [name]="option.icon" />
                <span
                  >{{ option.name }}<span class="view-more">{{ option.more }}</span></span
                >
              </button>
            }
          </nav>

          <!-- Una vista nueva por espacio: ni filtros ni fichas pasan de uno a otro. Tampoco si cambian los lugares, las categorías o la clase de espacio. -->
          @for (key of [space.id + space.kind + contentVersion()]; track key) {
            @switch (view()) {
              @case ('items') {
                <ht-inventory
                  [space]="space"
                  [fields]="fields()"
                  [linked]="linked()"
                  (linkShown)="linked.set(null)"
                  [checkAsked]="checkAsked()"
                  (checkShown)="checkAsked.set(false)"
                  (budgetAsked)="view.set('budget')"
                />
              }
              @case ('shopping') {
                @defer (on immediate) {
                  <ht-shopping [space]="space" />
                } @loading {
                  <div class="placeholder" role="status">
                    <span class="spinner" aria-hidden="true"></span>
                    Abriendo las listas…
                  </div>
                } @error {
                  <p class="alert alert-error" role="alert">
                    No se pudieron abrir las listas. Recarga la página.
                  </p>
                }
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
                (categoriesChanged)="contentChanged()"
                (removed)="settings.close()"
                (deleteAsked)="settings.close(); askDelete(space, deletion)"
              />
            }
          </ht-dialog>
          <ht-dialog #gallery size="wide" heading="Mis espacios">
            <ht-space-gallery
              (chosen)="gallery.close()"
              (remove)="gallery.close(); askDelete($event, deletion)"
              (add)="gallery.close(); another.open()"
            />
          </ht-dialog>
          <ht-dialog #another size="narrow" heading="Otro espacio">
            <ht-space-start (done)="another.close()" />
          </ht-dialog>
        } @else {
          <section class="start" aria-labelledby="start-title">
            <ht-cover class="start-scene" [kind]="start.kind()" />
            <h2 id="start-title">¿Qué almacén quieres ordenar?</h2>
            <p>
              Un espacio es el almacén de una casa o de una empresa. Solo lo ven las personas que
              invites.
            </p>
            <ht-space-start #start />
          </section>
        }
        <!-- Fuera del espacio: al eliminar el último, el aviso sigue ahí. -->
        <ht-dialog
          #deletion
          size="narrow"
          heading="¿Eliminar el espacio?"
          (closed)="deleting.set(null)"
        >
          @if (deleting(); as space) {
            <ht-space-delete
              [space]="space"
              (deleted)="deleted(space, deletion)"
              (cancelled)="deletion.close()"
            />
          }
        </ht-dialog>
      }
    }
    <p class="toast" role="status" [class.toast-shown]="notice()">{{ notice() }}</p>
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
  protected readonly checkAsked = signal(false);
  protected readonly contextOf = contextOf;
  protected readonly views = computed<{ id: View; name: string; more?: string; icon: IconName }[]>(
    () => [
      { id: 'items', name: contextOf(this.store.current()!.kind).items, icon: 'box' },
      { id: 'shopping', name: 'Listas', more: ' de compras', icon: 'basket' },
      { id: 'purchases', name: 'Comprado', icon: 'receipt' },
      { id: 'budget', name: 'Presupuesto', icon: 'wallet' },
    ],
  );
  protected readonly view = signal<View>(readPosition<View>(VIEW) ?? 'items');
  protected readonly contentVersion = signal(0);
  protected readonly settingsOpen = signal(false);
  /** El espacio que se está a punto de eliminar. */
  protected readonly deleting = signal<Space | null>(null);
  protected readonly notice = signal('');

  constructor() {
    this.store.load();
    effect(() => writePosition(VIEW, this.view()));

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

  protected askDelete(space: Space, dialog: Dialog): void {
    this.deleting.set(space);
    dialog.open();
  }

  protected deleted(space: Space, dialog: Dialog): void {
    dialog.close();
    this.notice.set(`«${space.name}» eliminado`);
    setTimeout(() => this.notice.set(''), 5000);
  }

  protected contentChanged(): void {
    this.contentVersion.update((n) => n + 1);
  }

  protected reloadFields(): void {
    this.fieldsRefresh.update((n) => n + 1);
  }

  private openLink(hash: string): void {
    const checked = checkedSpaceFromHash(hash);
    if (checked) {
      this.store.select(checked);
      this.view.set('items');
      this.checkAsked.set(true);
    }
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
