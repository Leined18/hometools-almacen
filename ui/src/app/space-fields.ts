import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { toUiProblem } from './problem';
import { CustomField, FieldType, Space, SpacesApi } from './spaces.api';

const TYPE_NAMES: Record<FieldType, string> = { TEXT: 'Texto', NUMBER: 'Número', DATE: 'Fecha' };

/** Campos propios del espacio: datos extra en la ficha de cada objeto. Los definen los propietarios. */
@Component({
  selector: 'ht-space-fields',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>Campos propios</h3>
    <p class="field-hint">
      Datos extra para todos los objetos, como «Número de serie» o «Garantía hasta».
    </p>
    @if (error(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
    }
    <ul class="rows">
      @for (field of fields(); track field.id) {
        <li>
          <span class="row-main">{{ field.name }}</span>
          <span class="chip">{{ typeNames[field.type] }}</span>
          @if (space().role === 'OWNER') {
            @if (deleting() === field.id) {
              <button type="button" class="button button-danger button-sm" (click)="remove(field)">
                Sí, borrar con sus datos
              </button>
            } @else {
              <button
                type="button"
                class="button button-danger-ghost button-sm"
                [attr.aria-label]="'Borrar el campo ' + field.name"
                (click)="deleting.set(field.id)"
              >
                Borrar
              </button>
            }
          }
        </li>
      }
    </ul>
    @if (space().role === 'OWNER') {
      <form class="inline-form" (submit)="add($event, name, type)">
        <input
          #name
          required
          maxlength="60"
          placeholder="Nombre del campo"
          aria-label="Nombre del campo"
        />
        <select #type aria-label="Tipo del campo">
          <option value="TEXT">Texto</option>
          <option value="NUMBER">Número</option>
          <option value="DATE">Fecha</option>
        </select>
        <button type="submit" class="button button-ghost">Añadir</button>
      </form>
    }
  `,
})
export class SpaceFields {
  readonly space = input.required<Space>();
  readonly fields = input.required<CustomField[]>();
  readonly changed = output<void>();

  private readonly api = inject(SpacesApi);
  protected readonly typeNames = TYPE_NAMES;
  protected readonly deleting = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected add(event: Event, name: HTMLInputElement, type: HTMLSelectElement): void {
    event.preventDefault();
    if (!name.value.trim()) {
      return;
    }
    this.run(this.api.addField(this.space().id, name.value, type.value as FieldType), () => {
      name.value = '';
      name.focus();
    });
  }

  protected remove(field: CustomField): void {
    this.run(this.api.deleteField(this.space().id, field.id), () => this.deleting.set(null));
  }

  private run(request$: Observable<unknown>, onSuccess: () => void): void {
    this.error.set(null);
    request$.subscribe({
      next: () => {
        onSuccess();
        this.changed.emit();
      },
      error: (err) => {
        const problem = toUiProblem(err);
        this.error.set(problem.fieldErrors['name'] ?? problem.message);
      },
    });
  }
}
