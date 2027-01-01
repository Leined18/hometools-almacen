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
import { firstValueFrom } from 'rxjs';
import { contextOf } from './context';
import { Icon } from './icon';
import { pictureIn } from './picture';
import { PLACE_PICTURES, PlaceArt } from './place-art';
import { toUiProblem } from './problem';
import { Place, PlacePicture, Space, SpacesApi } from './spaces.api';

/** Las que admite el servidor (`Place.MAX_PHOTOS`). */
const MAX_PHOTOS = 6;

/** Una foto del lugar: guardada, o recién elegida y sin enviar. */
type Photo = { id: string } | { fresh: string };
type Look = PlacePicture | Photo;

/** Alta y cambios de un lugar: su nombre y cómo se ve, con un dibujo o con fotos propias. */
@Component({
  selector: 'ht-place-form',
  imports: [Icon, PlaceArt],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form (submit)="save($event)" novalidate>
      @if (problem(); as message) {
        <p class="alert alert-error" role="alert">{{ message }}</p>
      }
      <label class="field">
        <span>Nombre <abbr title="obligatorio">*</abbr></span>
        <input
          maxlength="120"
          autocomplete="off"
          [placeholder]="'Ej.: ' + example()"
          [value]="name()"
          (input)="name.set($any($event.target).value)"
        />
      </label>
      <fieldset>
        <legend>Imagen</legend>
        <div class="looks">
          @for (option of pictures; track option.id) {
            <button
              type="button"
              class="look"
              [attr.aria-pressed]="look() === option.id"
              (click)="look.set(option.id)"
            >
              <ht-place-art [picture]="option.id" [empty]="true" />
              {{ option.name }}
            </button>
          }
          @for (photo of photos(); track photo; let i = $index) {
            <span class="own">
              <button
                type="button"
                class="look"
                [attr.aria-pressed]="look() === photo"
                (click)="look.set(photo)"
              >
                @if (freshOf(photo); as url) {
                  <img [src]="url" alt="" />
                } @else {
                  <ht-place-art [photoId]="$any(photo).id" />
                }
                Foto {{ i + 1 }}
              </button>
              <button
                type="button"
                class="icon-button icon-danger drop"
                [attr.aria-label]="'Quitar la foto ' + (i + 1)"
                (click)="drop(photo)"
              >
                ✕
              </button>
            </span>
          }
          @if (photos().length < max) {
            <label class="look add">
              <input
                type="file"
                accept="image/*"
                class="ht-visually-hidden"
                [disabled]="busy()"
                (change)="choose($event)"
              />
              <span class="plus"><ht-icon name="plus" /></span>
              Añadir foto
            </label>
          }
        </div>
      </fieldset>
      <footer class="dialog-actions">
        <button type="button" class="button button-ghost" (click)="cancelled.emit()">
          Cancelar
        </button>
        <button type="submit" class="button button-primary" [disabled]="busy() || !name().trim()">
          {{ busy() ? 'Guardando…' : 'Guardar' }}
        </button>
      </footer>
    </form>
  `,
  styles: `
    fieldset {
      margin: 8px 0 0;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: 8px;
      padding: 0;
      font-weight: 600;
      font-size: 0.92rem;
    }
    .looks {
      display: grid;
      gap: 10px;
      grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    }
    .own {
      position: relative;
      display: grid;
    }
    .look {
      position: relative;
      display: grid;
      align-content: end;
      justify-items: center;
      gap: 6px;
      width: 100%;
      padding: 8px 6px;
      border: 2px solid var(--ht-color-border);
      border-radius: 18px;
      color: var(--ht-color-text);
      background: var(--ht-color-surface-muted);
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;
    }
    .look:hover,
    .look[aria-pressed='true'] {
      border-color: var(--ht-color-primary);
    }
    .look[aria-pressed='true'] {
      background: var(--ht-color-primary-soft);
    }
    .look:focus-within {
      box-shadow: var(--ht-focus-ring);
    }
    img {
      width: 100%;
      aspect-ratio: 1.42;
      object-fit: cover;
      border-radius: 14px;
    }
    .drop {
      position: absolute;
      top: 4px;
      right: 4px;
      width: 32px;
      height: 32px;
      background: var(--ht-color-surface);
    }
    .add {
      border-style: dashed;
      background: none;
    }
    .plus {
      align-self: center;
      font-size: 1.5rem;
      color: var(--ht-color-primary);
    }
  `,
})
export class PlaceForm {
  readonly space = input.required<Space>();
  /** `null`: uno nuevo. */
  readonly place = input.required<Place | null>();
  readonly saved = output<Place>();
  readonly cancelled = output<void>();

  private readonly api = inject(SpacesApi);
  protected readonly pictures = PLACE_PICTURES;
  protected readonly max = MAX_PHOTOS;
  protected readonly example = computed(() => contextOf(this.space().kind).places[0]);
  /** Lo que ya sabe el servidor: si algo falla a medias, al reintentar se sigue desde aquí. */
  private readonly stored = linkedSignal(() => this.place());
  protected readonly name = linkedSignal(() => this.place()?.name ?? '');
  protected readonly photos = linkedSignal<Photo[]>(() =>
    (this.place()?.photos ?? []).map((id) => ({ id })),
  );
  protected readonly look = linkedSignal<Look>(
    () =>
      this.photos().find((photo) => 'id' in photo && photo.id === this.place()?.photoId) ??
      this.place()?.picture ??
      'BOX',
    { equal: () => false },
  );
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected freshOf(photo: Photo): string | null {
    return 'fresh' in photo ? photo.fresh : null;
  }

  protected async choose(event: Event): Promise<void> {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    try {
      const photo = { fresh: await pictureIn(file) };
      this.problem.set(null);
      this.photos.update((photos) => [...photos, photo]);
      this.look.set(photo);
    } catch {
      this.problem.set('No se pudo abrir esa foto. Prueba con otra.');
    }
  }

  protected drop(photo: Photo): void {
    const look = this.look();
    this.photos.update((photos) => photos.filter((other) => other !== photo));
    this.look.set(look === photo ? (this.stored()?.picture ?? 'BOX') : look);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.name().trim();
    if (!name || this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    try {
      this.saved.emit(await this.send(name));
    } catch (error) {
      const { message, fieldErrors } = toUiProblem(error);
      this.problem.set(fieldErrors['name'] ?? fieldErrors['file'] ?? message);
    } finally {
      this.busy.set(false);
    }
  }

  private async send(name: string): Promise<Place> {
    const space = this.space().id;
    const look = this.look();
    let place =
      this.stored() ??
      (await firstValueFrom(
        this.api.addPlace(space, name, typeof look === 'string' ? look : 'BOX'),
      ));
    this.stored.set(place);
    const kept = this.photos().flatMap((photo) => ('id' in photo ? photo.id : []));
    for (const id of place.photos.filter((photo) => !kept.includes(photo))) {
      place = await firstValueFrom(this.api.removePlacePhoto(space, place.id, id));
      this.stored.set(place);
    }
    let shown = look;
    for (const photo of this.photos()) {
      if ('id' in photo) continue;
      const before = place.photos;
      place = await firstValueFrom(this.api.addPlacePhoto(space, place.id, photo.fresh));
      this.stored.set(place);
      const sent = { id: place.photos.find((id) => !before.includes(id))! };
      if (shown === photo) shown = sent;
      this.photos.update((photos) => photos.map((other) => (other === photo ? sent : other)));
      this.look.set(shown);
    }
    const wanted =
      typeof shown === 'string' ? { picture: shown } : { photoId: (shown as { id: string }).id };
    const already =
      place.name === name &&
      ('picture' in wanted
        ? !place.photoId && place.picture === wanted.picture
        : place.photoId === wanted.photoId);
    return already ? place : firstValueFrom(this.api.editPlace(space, place.id, name, wanted));
  }
}
