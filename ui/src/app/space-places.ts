import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, EMPTY, Observable, switchMap } from 'rxjs';
import { contextOf } from './context';
import { Icon } from './icon';
import { pictogramFor, tileTone } from './pictogram';
import { toUiProblem } from './problem';
import { Place, Space, SpacesApi } from './spaces.api';

/** Lugares del espacio. Se crean solos al usarlos; aquí se ordenan: cambiar el nombre, juntarlos o borrarlos. */
@Component({
  selector: 'ht-space-places',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>Lugares</h3>
    <p class="field-hint">{{ hint() }}</p>
    @if (error(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
    }
    <ul class="rows">
      @for (place of places(); track place.id) {
        <li>
          @if (renaming() === place.id) {
            <form class="inline-form row-main" (submit)="rename($event, place, newName.value)">
              <input
                #newName
                required
                maxlength="120"
                [value]="place.name"
                [attr.aria-label]="'Nuevo nombre de ' + place.name"
              />
              <button type="submit" class="button button-primary button-sm">Guardar</button>
              <button
                type="button"
                class="button button-ghost button-sm"
                (click)="renaming.set(null)"
              >
                Cancelar
              </button>
            </form>
          } @else if (deleting() === place.id) {
            <span class="row-main">Al borrar «{{ place.name }}», sus cosas pasan a</span>
            <select #target class="select-sm" aria-label="Lugar al que pasan sus cosas">
              <option value="">Sin lugar</option>
              @for (other of places(); track other.id) {
                @if (other.id !== place.id) {
                  <option [value]="other.id">{{ other.name }}</option>
                }
              }
            </select>
            <button
              type="button"
              class="button button-danger button-sm"
              (click)="remove(place, target.value)"
            >
              Borrar
            </button>
            <button
              type="button"
              class="button button-ghost button-sm"
              (click)="deleting.set(null)"
            >
              Cancelar
            </button>
          } @else {
            <span class="tile tile-sm" [attr.data-tone]="tone(place.name)">
              <ht-icon [name]="pictogram(place.name)" />
            </span>
            <span class="row-main">{{ place.name }}</span>
            @if (owner()) {
              <button
                type="button"
                class="icon-button"
                title="Renombrar"
                [attr.aria-label]="'Cambiar el nombre de ' + place.name"
                (click)="startRename(place)"
              >
                <ht-icon name="pencil" />
              </button>
              <button
                type="button"
                class="icon-button icon-danger"
                title="Borrar"
                [attr.aria-label]="'Borrar el lugar ' + place.name"
                (click)="startDelete(place)"
              >
                <ht-icon name="trash" />
              </button>
            }
          }
        </li>
      }
    </ul>
    <form class="inline-form" (submit)="add($event, name)">
      <input
        #name
        required
        maxlength="120"
        placeholder="Nombre del lugar"
        aria-label="Nombre del lugar"
      />
      <button type="submit" class="button button-ghost">Añadir</button>
    </form>
  `,
})
export class SpacePlaces {
  readonly space = input.required<Space>();
  /** Ha cambiado dónde están las cosas. */
  readonly changed = output<void>();

  private readonly api = inject(SpacesApi);
  private readonly spaceId = computed(() => this.space().id);
  protected readonly hint = computed(() => contextOf(this.space().kind).placesHint);
  private readonly refresh = signal(0);
  protected readonly pictogram = pictogramFor;
  protected readonly tone = tileTone;
  protected readonly owner = computed(() => this.space().role === 'OWNER');
  protected readonly places = signal<Place[]>([]);
  protected readonly renaming = signal<string | null>(null);
  protected readonly deleting = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    combineLatest([toObservable(this.spaceId), toObservable(this.refresh)])
      .pipe(
        switchMap(([id]) =>
          this.api.places(id).pipe(
            catchError((err) => {
              this.error.set(toUiProblem(err).message);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((places) => this.places.set(places));
  }

  protected startRename(place: Place): void {
    this.deleting.set(null);
    this.renaming.set(place.id);
  }

  protected startDelete(place: Place): void {
    this.renaming.set(null);
    this.deleting.set(place.id);
  }

  protected add(event: Event, name: HTMLInputElement): void {
    event.preventDefault();
    if (name.value.trim()) {
      this.run(this.api.addPlace(this.spaceId(), name.value), () => {
        name.value = '';
        name.focus();
      });
    }
  }

  protected rename(event: Event, place: Place, name: string): void {
    event.preventDefault();
    if (name.trim()) {
      this.run(this.api.renamePlace(this.spaceId(), place.id, name), () => this.renaming.set(null));
    }
  }

  protected remove(place: Place, moveTo: string): void {
    this.run(this.api.deletePlace(this.spaceId(), place.id, moveTo || null), () =>
      this.deleting.set(null),
    );
  }

  private run(request$: Observable<unknown>, onSuccess: () => void): void {
    this.error.set(null);
    request$.subscribe({
      next: () => {
        onSuccess();
        this.refresh.update((n) => n + 1);
        this.changed.emit();
      },
      error: (err) => {
        const problem = toUiProblem(err);
        this.error.set(problem.fieldErrors['name'] ?? problem.message);
      },
    });
  }
}
