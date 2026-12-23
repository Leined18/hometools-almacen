import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Item } from './items.api';
import { CustomField } from './spaces.api';

/** Ficha de un objeto. Solo enseña los datos que tiene. */
@Component({
  selector: 'ht-item-detail',
  imports: [CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="detail">
      <div>
        <dt>Cantidad</dt>
        <dd>
          {{ item().quantity }}
          @if (item().low) {
            <span class="chip chip-low">Queda poco</span>
          }
        </dd>
      </div>
      <div>
        <dt>Dónde está</dt>
        <dd>{{ item().location ?? 'Sin indicar' }}</dd>
      </div>
      @if (item().category; as category) {
        <div>
          <dt>Categoría</dt>
          <dd>{{ category }}</dd>
        </div>
      }
      @if (item().minQuantity; as min) {
        <div>
          <dt>Avisar cuando queden</dt>
          <dd>{{ min }}</dd>
        </div>
      }
      @if (item().price !== null) {
        <div>
          <dt>Precio por unidad</dt>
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
})
export class ItemDetail {
  readonly item = input.required<Item>();
  readonly fields = input.required<CustomField[]>();
  protected readonly filled = computed(() =>
    this.fields().filter((field) => this.item().customValues[field.id]),
  );
}
