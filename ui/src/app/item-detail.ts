import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { expiryLabel } from './expiry';
import { Item } from './items.api';
import { CustomField } from './spaces.api';
import { formatQuantity, PRICE_LABELS } from './units';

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
      @if (item().category; as category) {
        <div>
          <dt>Categoría</dt>
          <dd>{{ category }}</dd>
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
})
export class ItemDetail {
  readonly item = input.required<Item>();
  readonly fields = input.required<CustomField[]>();
  protected readonly quantity = formatQuantity;
  protected readonly expiryLabel = expiryLabel;
  protected readonly undated = computed(() =>
    this.item().expiries.reduce((left, expiry) => left - expiry.quantity, this.item().quantity),
  );
  protected readonly priceLabels = PRICE_LABELS;
  protected readonly filled = computed(() =>
    this.fields().filter((field) => this.item().customValues[field.id]),
  );
}
