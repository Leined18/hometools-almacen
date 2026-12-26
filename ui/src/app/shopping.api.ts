import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Item, PageOf } from './items.api';
import { MeasureUnit } from './units';

export type Priority = 'HIGH' | 'NORMAL' | 'LOW';

export interface ShoppingInput {
  name: string;
  category: string | null;
  location: string | null;
  quantity: number;
  unit: MeasureUnit;
  /** Precio estimado por unidad, kilo o litro. */
  price: number | null;
  priority: Priority;
  /** Fecha límite, AAAA-MM-DD. */
  neededBy: string | null;
  /** Para más adelante: no cuenta en la compra del mes. */
  later: boolean;
}

export interface ShoppingEntry extends ShoppingInput {
  id: string;
  itemId: string | null;
  /** Lo que costará en total. */
  estimate: number | null;
  /** Lo añadió la app porque quedaba poco. */
  automatic: boolean;
  createdAt: string;
  version: number;
}

export interface PurchaseInput {
  quantity: number;
  /** Lo pagado en total. */
  total: number | null;
  location: string | null;
  /** Cuándo caduca, AAAA-MM-DD. */
  expiresOn: string | null;
}

export interface Purchase {
  id: string;
  itemId: string | null;
  name: string;
  category: string | null;
  location: string | null;
  quantity: number;
  unit: MeasureUnit;
  total: number | null;
  purchasedAt: string;
  receiptId: string | null;
}

/** Cliente de la API de compras. */
@Injectable({ providedIn: 'root' })
export class ShoppingApi {
  private readonly http = inject(HttpClient);
  private readonly base = 'api/v1';

  list(spaceId: string): Observable<ShoppingEntry[]> {
    return this.http.get<ShoppingEntry[]>(`${this.base}/spaces/${spaceId}/shopping`);
  }

  /** Basta el nombre: la API completa lo demás con el objeto del almacén que se llame igual. */
  add(
    spaceId: string,
    input: Pick<ShoppingInput, 'name'> & Partial<ShoppingInput>,
  ): Observable<ShoppingEntry> {
    return this.http.post<ShoppingEntry>(`${this.base}/spaces/${spaceId}/shopping`, input);
  }

  /** Envía la versión que se editó: si otra persona guardó antes, la API responde 412. */
  update(entry: ShoppingEntry, input: ShoppingInput): Observable<ShoppingEntry> {
    return this.http.put<ShoppingEntry>(`${this.base}/shopping/${entry.id}`, input, {
      headers: { 'If-Match': `"${entry.version}"` },
    });
  }

  remove(entry: ShoppingEntry): Observable<void> {
    return this.http.delete<void>(`${this.base}/shopping/${entry.id}`);
  }

  purchase(entry: ShoppingEntry, input: PurchaseInput): Observable<Item> {
    return this.http.post<Item>(`${this.base}/shopping/${entry.id}/purchase`, input);
  }

  /** Corrige lo que se pagó; no cambia el precio del objeto. */
  correctTotal(purchase: Purchase, total: number | null): Observable<Purchase> {
    return this.http.put<Purchase>(`${this.base}/purchases/${purchase.id}/total`, { total });
  }

  history(spaceId: string, page: number): Observable<PageOf<Purchase>> {
    const params = new HttpParams().set('page', page);
    return this.http.get<PageOf<Purchase>>(`${this.base}/spaces/${spaceId}/purchases`, { params });
  }
}
