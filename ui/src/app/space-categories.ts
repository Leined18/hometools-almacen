import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, switchMap } from 'rxjs';
import { labelsOf } from './categories';
import { Icon } from './icon';
import { ItemsApi } from './items.api';
import { pictogramFor, tileTone } from './pictogram';
import { toUiProblem } from './problem';
import { Space } from './spaces.api';

/** Etiquetas en uso. Se crean solas al usarlas; aquí se eliminan las que sobran. */
@Component({
  selector: 'ht-space-categories',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
    }
    @if (categories().length > 0) {
      <h3>Etiquetas</h3>
      <p class="field-hint">Se añaden solas al usarlas. Al eliminar una, sus objetos se quedan.</p>
      <ul class="rows">
        @for (name of categories(); track name) {
          <li>
            @if (deleting() === name) {
              <span class="row-main">
                ¿Eliminar «{{ name }}»? Lo que la tenga se queda sin ella.
              </span>
              <button
                type="button"
                class="button button-danger button-sm"
                [disabled]="busy()"
                (click)="remove(name)"
              >
                Eliminar
              </button>
              <button
                type="button"
                class="button button-ghost button-sm"
                (click)="deleting.set(null)"
              >
                Cancelar
              </button>
            } @else {
              <span class="tile tile-sm" [attr.data-tone]="tone(name)">
                <ht-icon [name]="pictogram(name)" />
              </span>
              <span class="row-main">{{ name }}</span>
              <button
                type="button"
                class="icon-button icon-danger"
                title="Eliminar"
                [attr.aria-label]="'Eliminar la etiqueta ' + name"
                (click)="deleting.set(name)"
              >
                <ht-icon name="trash" />
              </button>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class SpaceCategories {
  readonly space = input.required<Space>();
  /** Hay objetos que se han quedado sin esa etiqueta. */
  readonly changed = output<void>();

  private readonly api = inject(ItemsApi);
  protected readonly pictogram = pictogramFor;
  protected readonly tone = tileTone;
  protected readonly categories = signal<string[]>([]);
  protected readonly deleting = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    toObservable(this.space)
      .pipe(
        switchMap((space) =>
          this.api.facets(space.id).pipe(
            catchError((err) => {
              this.error.set(toUiProblem(err).message);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((facets) => this.categories.set(labelsOf(facets)));
  }

  protected remove(name: string): void {
    this.busy.set(true);
    this.error.set(null);
    this.api.deleteCategory(this.space().id, name).subscribe({
      next: () => {
        this.busy.set(false);
        this.deleting.set(null);
        // El servidor no distingue mayúsculas: «ropa» se va con «Ropa».
        const gone = name.toLowerCase();
        this.categories.update((all) => all.filter((other) => other.toLowerCase() !== gone));
        this.changed.emit();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(toUiProblem(err).message);
      },
    });
  }
}
