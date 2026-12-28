import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { contextOf } from './context';
import { Icon } from './icon';
import { SpaceScene } from './space-scene';
import { Space } from './spaces.api';
import { SpacesStore } from './spaces.store';

/** Todos mis espacios: entrar en uno, eliminarlo o añadir otro. */
@Component({
  selector: 'ht-space-gallery',
  imports: [Icon, SpaceScene],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="spaces">
      @for (space of store.spaces(); track space.id) {
        <li class="space" [class.current]="space.id === store.current()?.id">
          <button
            type="button"
            class="open"
            [attr.aria-current]="space.id === store.current()?.id ? 'true' : null"
            (click)="open(space)"
          >
            <ht-space-scene class="scene" [space]="space" />
            <span class="text">
              <strong>{{ space.name }}</strong>
              <small>
                {{ contextOf(space.kind).name }} ·
                {{ space.role === 'OWNER' ? 'Propietario' : 'Miembro' }}
              </small>
            </span>
          </button>
          @if (space.id === store.current()?.id) {
            <span class="here">Estás aquí</span>
          }
          @if (space.role === 'OWNER') {
            <button
              type="button"
              class="icon-button remove"
              [attr.aria-label]="'Eliminar el espacio ' + space.name"
              title="Eliminar"
              (click)="remove.emit(space)"
            >
              <ht-icon name="trash" />
            </button>
          }
        </li>
      }
      <li>
        <button type="button" class="add" (click)="add.emit()">
          <span><ht-icon name="plus" /></span>
          Añadir otro espacio
        </button>
      </li>
    </ul>
  `,
  styles: `
    .spaces {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr));
      gap: 14px;
    }
    .space {
      position: relative;
      border: 1px solid var(--ht-color-border);
      border-radius: 18px;
      background: var(--ht-color-surface-muted);
      transition:
        border-color var(--ht-duration-fast),
        transform var(--ht-duration-normal) var(--ht-ease);
    }
    @media (hover: hover) {
      .space:hover {
        border-color: var(--ht-color-primary);
        transform: translateY(-2px);
      }
    }
    .current {
      border-color: var(--ht-color-primary);
    }
    .open {
      display: block;
      width: 100%;
      padding: 0;
      border: 0;
      border-radius: 17px;
      background: none;
      text-align: left;
      cursor: pointer;
    }
    .scene {
      height: 112px;
      border-radius: 17px 17px 0 0;
    }
    .text {
      display: grid;
      gap: 2px;
      padding: 12px 56px 14px 16px;
      overflow-wrap: anywhere;
    }
    strong {
      font-family: var(--ht-font-display);
      font-size: 1.1rem;
    }
    small {
      color: var(--ht-color-text-muted);
      font-size: 0.88rem;
    }
    .here {
      position: absolute;
      top: 10px;
      left: 10px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 650;
      color: var(--ht-color-text-on-primary);
      background: var(--ht-color-primary);
      pointer-events: none;
    }
    .remove {
      position: absolute;
      right: 8px;
      bottom: 12px;
      width: 44px;
      height: 44px;
    }
    .remove:hover {
      color: var(--ht-color-danger);
      background: var(--ht-color-danger-soft);
    }
    .add {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      height: 100%;
      min-height: 120px;
      padding: 16px;
      border: 2px dashed var(--ht-color-border);
      border-radius: 18px;
      background: none;
      font-weight: 600;
      cursor: pointer;
    }
    .add:hover {
      border-color: var(--ht-color-primary);
      color: var(--ht-color-primary-strong);
    }
    .add span {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      color: var(--ht-color-primary);
      background: var(--ht-color-primary-soft);
    }
  `,
})
export class SpaceGallery {
  protected readonly store = inject(SpacesStore);
  protected readonly contextOf = contextOf;
  /** Ya se ha elegido uno. */
  readonly chosen = output<void>();
  readonly remove = output<Space>();
  readonly add = output<void>();

  protected open(space: Space): void {
    this.store.select(space.id);
    this.chosen.emit();
  }
}
