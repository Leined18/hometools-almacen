import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toUiProblem } from './problem';
import { SpaceFields } from './space-fields';
import { SpaceMembers } from './space-members';
import { SpacePlaces } from './space-places';
import { CustomField, Space, SpaceKind, SpacesApi } from './spaces.api';
import { SpacesStore } from './spaces.store';

/** Ajustes de un espacio: nombre, personas, lugares, campos propios, y salir o borrarlo. */
@Component({
  selector: 'ht-space-settings',
  imports: [SpaceFields, SpaceMembers, SpacePlaces],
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
    <ht-space-fields
      class="section"
      [space]="space()"
      [fields]="fields()"
      (changed)="fieldsChanged.emit()"
    />
    <footer class="section danger-zone">
      @if (confirming(); as action) {
        <p>
          {{
            action === 'leave'
              ? 'Dejarás de ver este almacén. Para volver necesitarás otra invitación.'
              : 'Se borrará el espacio con todos sus objetos, para todas las personas. No se puede deshacer.'
          }}
        </p>
        <button type="button" class="button button-ghost" (click)="confirming.set(null)">
          Cancelar
        </button>
        <button type="button" class="button button-danger" (click)="confirm(action)">
          {{ action === 'leave' ? 'Salir' : 'Borrar todo' }}
        </button>
      } @else {
        <button type="button" class="button button-danger-ghost" (click)="confirming.set('leave')">
          Salir del espacio
        </button>
        @if (space().role === 'OWNER') {
          <button
            type="button"
            class="button button-danger-ghost"
            (click)="confirming.set('delete')"
          >
            Borrar el espacio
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
  /** Ya no estoy en el espacio, o ya no existe. */
  readonly removed = output<void>();

  private readonly api = inject(SpacesApi);
  private readonly store = inject(SpacesStore);
  private readonly members = viewChild.required(SpaceMembers);
  protected readonly confirming = signal<'leave' | 'delete' | null>(null);
  protected readonly error = signal<string | null>(null);

  protected rename(event: Event, name: string, kind: string): void {
    event.preventDefault();
    this.error.set(null);
    this.api.edit(this.space().id, name, kind as SpaceKind).subscribe({
      next: (space) => this.store.put(space),
      error: (err) => this.error.set(toUiProblem(err).message),
    });
  }

  protected confirm(action: 'leave' | 'delete'): void {
    this.confirming.set(null);
    if (action === 'leave') {
      this.members().leave();
      return;
    }
    const id = this.space().id;
    this.api.delete(id).subscribe({
      next: () => {
        this.store.remove(id);
        this.removed.emit();
      },
      error: (err) => this.error.set(toUiProblem(err).message),
    });
  }
}
