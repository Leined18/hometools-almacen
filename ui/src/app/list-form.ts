import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { Observable } from 'rxjs';
import { Icon, IconName } from './icon';
import { listsFor } from './lists';
import { toUiProblem } from './problem';
import { ShoppingApi, SpaceList } from './shopping.api';
import { Space } from './spaces.api';

/** Los iconos entre los que se elige: lo que se suele comprar. */
const ICONS: readonly IconName[] = [
  'basket',
  'food',
  'cup',
  'drop',
  'shirt',
  'sofa',
  'tool',
  'gift',
  'bolt',
  'bed',
  'folder',
  'home',
];

/** Crear una lista de compras, con una de las propuestas o con nombre propio, y cambiarla o eliminarla. */
@Component({
  selector: 'ht-list-form',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form (submit)="save($event)" novalidate>
      @if (problem(); as message) {
        <p class="alert alert-error" role="alert">{{ message }}</p>
      }
      @if (suggested().length > 0) {
        <div class="options" role="group" aria-label="Listas propuestas">
          @for (option of suggested(); track option.id) {
            <button
              type="button"
              class="button button-ghost"
              [disabled]="busy()"
              (click)="create(option.name, option.icon, option.id)"
            >
              <ht-icon [name]="option.icon" /> {{ option.name }}
            </button>
          }
        </div>
        <p class="field-hint">O ponle el nombre que quieras:</p>
      }
      <label class="field">
        <span>Nombre</span>
        <input
          maxlength="40"
          autocomplete="off"
          placeholder="Ej.: Cumpleaños de Ana"
          [value]="name()"
          (input)="name.set($any($event.target).value)"
        />
      </label>
      <div class="options icons" role="group" aria-label="Icono">
        @for (option of icons; track option) {
          <button
            type="button"
            class="icon-button"
            [attr.aria-label]="'Icono ' + $index + 1"
            [attr.aria-pressed]="icon() === option"
            (click)="icon.set(option)"
          >
            <ht-icon [name]="option" />
          </button>
        }
      </div>
      @if (deleting()) {
        <p role="alert">Lo que tenga apuntado pasa a tu lista principal. ¿La eliminas?</p>
      }
      <footer class="dialog-actions">
        @if (list(); as current) {
          @if (!current.usual) {
            <button
              type="button"
              class="button push-left"
              [class]="deleting() ? 'button-danger' : 'button-danger-ghost'"
              [disabled]="busy()"
              (click)="deleting() ? remove(current) : deleting.set(true)"
            >
              {{ deleting() ? 'Sí, eliminar' : 'Eliminar' }}
            </button>
          }
        }
        <button type="button" class="button button-ghost" (click)="cancelled.emit()">
          Cancelar
        </button>
        <button type="submit" class="button button-primary" [disabled]="busy() || !name().trim()">
          {{ list() ? 'Guardar' : 'Crear lista' }}
        </button>
      </footer>
    </form>
  `,
  styles: `
    .options {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }
    .icons {
      margin-top: 12px;
    }
    .icons [aria-pressed='true'] {
      color: var(--ht-color-text-on-primary);
      background: var(--ht-color-primary);
    }
  `,
})
export class ListForm {
  readonly space = input.required<Space>();
  /** La que se cambia; `null`: una nueva. */
  readonly list = input.required<SpaceList | null>();
  readonly lists = input.required<SpaceList[]>();
  /** La que queda a la vista; `null` si se ha eliminado. */
  readonly saved = output<SpaceList | null>();
  readonly cancelled = output<void>();

  private readonly api = inject(ShoppingApi);
  protected readonly icons = ICONS;
  protected readonly name = linkedSignal(() => this.list()?.name ?? '');
  protected readonly icon = linkedSignal<string>(() => this.list()?.icon ?? 'basket');
  protected readonly deleting = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  /** Las propuestas que aún no tiene. */
  protected readonly suggested = computed(() =>
    this.list()
      ? []
      : listsFor(this.space().kind).filter(({ id }) => !this.lists().some((l) => l.code === id)),
  );

  protected create(name: string, icon: string, template?: string): void {
    this.run(this.api.addList(this.space().id, { name, icon, template }), (list) => list);
  }

  protected save(event: Event): void {
    event.preventDefault();
    const name = this.name().trim();
    if (!name || this.busy()) return;
    const list = this.list();
    if (list) {
      const change = { name, icon: this.icon() };
      this.run(this.api.editList(this.space().id, list.code, change), (saved) => saved);
    } else {
      this.create(name, this.icon());
    }
  }

  protected remove(list: SpaceList): void {
    this.run(this.api.removeList(this.space().id, list.code), () => null);
  }

  private run<T>(request$: Observable<T>, result: (response: T) => SpaceList | null): void {
    this.busy.set(true);
    this.problem.set(null);
    request$.subscribe({
      next: (response) => {
        this.busy.set(false);
        this.saved.emit(result(response));
      },
      error: (err) => {
        this.busy.set(false);
        const { message, fieldErrors } = toUiProblem(err);
        this.problem.set(fieldErrors['name'] ?? message);
      },
    });
  }
}
