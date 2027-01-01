import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Observable } from 'rxjs';
import { expiryLabel } from './expiry';
import { ItemArt } from './item-art';
import { ItemPhoto } from './item-photo';
import { Item, ItemsApi } from './items.api';
import { pictureIn } from './picture';
import { toUiProblem } from './problem';
import { CustomField } from './spaces.api';
import { formatQuantity, PRICE_LABELS } from './units';

/** Ficha de un objeto. Solo enseña los datos que tiene. */
@Component({
  selector: 'ht-item-detail',
  imports: [CurrencyPipe, DatePipe, ItemArt, ItemPhoto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      <ht-item-photo [photo]="item().photo" [alt]="'Foto de ' + item().name">
        <ht-item-art [item]="item()" />
      </ht-item-photo>
      @if (item().photo?.fromCatalog) {
        <figcaption class="field-hint">Foto: Open Food Facts, CC BY-SA</figcaption>
      }
    </figure>
    <p class="photo-actions">
      <label class="button button-ghost button-sm pick">
        <input
          type="file"
          accept="image/*"
          class="ht-visually-hidden"
          [disabled]="busy()"
          (change)="choose($event)"
        />
        {{ busy() ? 'Guardando…' : item().photo ? 'Cambiar la foto' : 'Poner una foto' }}
      </label>
      @if (item().photo) {
        <button
          type="button"
          class="button button-ghost button-sm"
          [disabled]="busy()"
          (click)="remove()"
        >
          Quitar la foto
        </button>
      }
    </p>
    @if (problem(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
    }
    <dl class="detail">
      <div>
        <dt>Cantidad</dt>
        <dd>
          {{ quantity(item().quantity, item().unit) }}
          @if (item().low) {
            <span class="chip chip-low">Queda poco</span>
          }
        </dd>
      </div>
      <div>
        <dt>Dónde está</dt>
        <dd>{{ item().location ?? 'Sin indicar' }}</dd>
      </div>
      @if (labels().length > 0) {
        <div>
          <dt>Etiquetas</dt>
          <dd class="labels">
            @for (label of labels(); track label) {
              <span class="chip">{{ label }}</span>
            }
          </dd>
        </div>
      }
      @if (item().minQuantity; as min) {
        <div>
          <dt>Avisar cuando queden</dt>
          <dd>{{ quantity(min, item().unit) }}</dd>
        </div>
      }
      @if (item().expiries.length > 0) {
        <div>
          <dt>Caducidad</dt>
          @for (expiry of item().expiries; track expiry.expiresOn) {
            <dd>
              {{ expiry.expiresOn | date: 'd/M/y' }}
              · {{ quantity(expiry.quantity, item().unit) }}
              @if (expiryLabel(expiry.expiresOn); as label) {
                <span class="chip chip-low">{{ label }}</span>
              }
            </dd>
          }
          @if (undated() > 0) {
            <dd>Sin fecha · {{ quantity(undated(), item().unit) }}</dd>
          }
        </div>
      }
      @if (item().price !== null) {
        <div>
          <dt>Precio {{ priceLabels[item().unit] }}</dt>
          <dd>{{ item().price | currency: 'EUR' }}</dd>
        </div>
      }
      @for (field of filled(); track field.id) {
        <div>
          <dt>{{ field.name }}</dt>
          <dd>
            @if (field.type === 'DATE') {
              {{ item().customValues[field.id] | date: 'd/M/y' }}
            } @else {
              {{ item().customValues[field.id] }}
            }
          </dd>
        </div>
      }
      @if (item().notes; as notes) {
        <div class="detail-wide">
          <dt>Notas</dt>
          <dd class="pre">{{ notes }}</dd>
        </div>
      }
    </dl>
    <p class="field-hint">
      Nº {{ item().number }} · Última modificación: {{ item().updatedAt | date: 'd/M/y, H:mm' }}
    </p>
  `,
  styles: `
    figure {
      margin: 0 0 8px;
    }
    ht-item-photo {
      height: min(46vh, 400px);
      border-radius: 22px;
    }
    figcaption {
      margin: 4px 0 0;
    }
    .photo-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 0 0 16px;
    }
    .labels {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .pick {
      position: relative;
    }
    .pick:focus-within {
      box-shadow: var(--ht-focus-ring);
    }
  `,
})
export class ItemDetail {
  readonly item = input.required<Item>();
  readonly fields = input.required<CustomField[]>();
  /** Tiene otra foto, o ninguna. */
  readonly changed = output<Item>();

  private readonly api = inject(ItemsApi);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly quantity = formatQuantity;
  protected readonly expiryLabel = expiryLabel;
  protected readonly undated = computed(() =>
    this.item().expiries.reduce((left, expiry) => left - expiry.quantity, this.item().quantity),
  );
  protected readonly labels = computed(() =>
    [this.item().category ?? [], this.item().tags ?? []].flat(),
  );
  protected readonly priceLabels = PRICE_LABELS;
  protected readonly filled = computed(() =>
    this.fields().filter((field) => this.item().customValues[field.id]),
  );

  protected async choose(event: Event): Promise<void> {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0];
    picker.value = '';
    if (!file || this.busy()) return;
    const { id } = this.item();
    this.busy.set(true);
    try {
      this.apply(this.api.putPhoto(id, await pictureIn(file)));
    } catch {
      this.busy.set(false);
      this.problem.set('No se pudo abrir esa foto. Prueba con otra.');
    }
  }

  protected remove(): void {
    this.apply(this.api.removePhoto(this.item().id));
  }

  private apply(change: Observable<Item>): void {
    this.busy.set(true);
    this.problem.set(null);
    change.subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.changed.emit(saved);
      },
      error: (err) => {
        this.busy.set(false);
        this.problem.set(toUiProblem(err).message);
      },
    });
  }
}
