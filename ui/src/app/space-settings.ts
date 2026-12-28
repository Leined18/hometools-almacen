import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from './icon';
import { toUiProblem } from './problem';
import { SpaceCategories } from './space-categories';
import { SpaceFields } from './space-fields';
import { SpaceMembers } from './space-members';
import { SpacePlaces } from './space-places';
import { CustomField, Space, SpaceKind, SpacesApi } from './spaces.api';
import { SpacesStore } from './spaces.store';

/** Ajustes de un espacio: nombre, personas, lugares, categorías, campos propios, y salir o eliminarlo. */
@Component({
  selector: 'ht-space-settings',
  imports: [Icon, SpaceCategories, SpaceFields, SpaceMembers, SpacePlaces],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
    }
    @if (space().role === 'OWNER') {
      <form class="inline-form" (submit)="rename($event, name.value, kind.value)">
        <input
          #name
          required
          maxlength="80"
          [value]="space().name"
          aria-label="Nombre del espacio"
        />
        <select #kind aria-label="Tipo de espacio">
          <option value="HOME" [selected]="space().kind === 'HOME'">Casa</option>
          <option value="BUSINESS" [selected]="space().kind === 'BUSINESS'">Empresa</option>
        </select>
        <button type="submit" class="button button-ghost">Guardar</button>
      </form>
    }
    <ht-space-members class="section" [space]="space()" (left)="removed.emit()" />
    <ht-space-places class="section" [space]="space()" (changed)="placesChanged.emit()" />
    @if (space().role === 'OWNER') {
      <ht-space-categories class="section" [space]="space()" (changed)="categoriesChanged.emit()" />
    }
    <ht-space-fields
      class="section"
      [space]="space()"
      [fields]="fields()"
      (changed)="fieldsChanged.emit()"
    />
    <footer class="section danger-zone">
      @if (leaving()) {
        <p>Dejarás de ver este almacén. Para volver necesitarás otra invitación.</p>
        <button type="button" class="button button-ghost" (click)="leaving.set(false)">
          Cancelar
        </button>
        <button type="button" class="button button-danger" (click)="leave()">Salir</button>
      } @else {
        <button type="button" class="button button-danger-ghost" (click)="leaving.set(true)">
          Salir del espacio
        </button>
        @if (space().role === 'OWNER') {
          <button type="button" class="button button-danger-ghost" (click)="deleteAsked.emit()">
            <ht-icon name="trash" /> Eliminar espacio
          </button>
        }
      }
    </footer>
  `,
})
export class SpaceSettings {
  readonly space = input.required<Space>();
  readonly fields = input.required<CustomField[]>();
  readonly fieldsChanged = output<void>();
  readonly placesChanged = output<void>();
  readonly categoriesChanged = output<void>();
  /** Ya no estoy en el espacio, o ya no existe. */
  readonly removed = output<void>();
  /** Quiere eliminarlo: la confirmación la pide quien abre los ajustes. */
  readonly deleteAsked = output<void>();

  private readonly api = inject(SpacesApi);
  private readonly store = inject(SpacesStore);
  private readonly members = viewChild.required(SpaceMembers);
  protected readonly leaving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected rename(event: Event, name: string, kind: string): void {
    event.preventDefault();
    this.error.set(null);
    this.api.edit(this.space().id, name, kind as SpaceKind).subscribe({
      next: (space) => this.store.put(space),
      error: (err) => this.error.set(toUiProblem(err).message),
    });
  }

  protected leave(): void {
    this.leaving.set(false);
    this.members().leave();
  }
}
