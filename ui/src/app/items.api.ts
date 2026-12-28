import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { toBlob } from './picture';
import { MeasureUnit } from './units';

export interface Expiry {
  /** AAAA-MM-DD. */
  expiresOn: string;
  quantity: number;
}

export interface ItemInput {
  name: string;
  category: string | null;
  location: string | null;
  notes: string | null;
  /** Un entero: unidades, gramos o mililitros, según `unit`. */
  quantity: number;
  unit: MeasureUnit;
  /** Con esta cantidad o menos, «queda poco». */
  minQuantity: number | null;
  /** Precio por unidad, kilo o litro. */
  price: number | null;
  /** Valores de los campos propios, por id de campo. */
  customValues: Record<string, string>;
  /** Cuánto caduca cada día, primero lo más próximo. Lo que no está aquí no tiene fecha. */
  expiries: Expiry[];
}

/** La foto de un objeto. Si cambia, cambia su id. */
export interface PhotoRef {
  id: string;
  /** Es del catálogo público, no de la casa: hay que decir de dónde sale. */
  fromCatalog: boolean;
}

export interface Item extends ItemInput {
  id: string;
  spaceId: string;
  number: number;
  low: boolean;
  photo: PhotoRef | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface PageOf<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface ItemQuery {
  q: string;
  category: string;
  location: string;
  /** Solo lo que no tiene lugar. */
  unplaced: boolean;
  low: boolean;
  /** Lo que caduca pronto o ya caducó, primero lo más urgente. */
  expiring: boolean;
  page: number;
  size: number;
}

/** Categorías en uso y lugares del espacio, para los filtros y las sugerencias. */
export interface Facets {
  categories: string[];
  locations: string[];
  lowCount: number;
  expiringCount: number;
  /** Lo que vale lo que hay, sin lo que no tiene precio. */
  stockValue: number;
  unpricedCount: number;
}

export const NO_FACETS: Facets = {
  categories: [],
  locations: [],
  lowCount: 0,
  expiringCount: 0,
  stockValue: 0,
  unpricedCount: 0,
};

/** Cliente de la API del inventario. Rutas relativas: funciona sola y detrás del gateway. */
@Injectable({ providedIn: 'root' })
export class ItemsApi {
  private readonly http = inject(HttpClient);
  private readonly base = 'api/v1';

  search(spaceId: string, query: ItemQuery): Observable<PageOf<Item>> {
    let params = new HttpParams().set('page', query.page).set('size', query.size);
    for (const key of ['q', 'category', 'location'] as const) {
      const value = query[key].trim();
      if (value) {
        params = params.set(key, value);
      }
    }
    if (query.unplaced) {
      params = params.set('unplaced', true);
    }
    if (query.low) {
      params = params.set('low', true);
    }
    if (query.expiring) {
      params = params.set('expiring', true);
    }
    return this.http.get<PageOf<Item>>(`${this.base}/spaces/${spaceId}/items`, { params });
  }

  /** Cuántos objetos tiene el espacio. */
  count(spaceId: string): Observable<number> {
    const params = new HttpParams().set('page', 0).set('size', 1);
    return this.http
      .get<PageOf<Item>>(`${this.base}/spaces/${spaceId}/items`, { params })
      .pipe(map((page) => page.totalItems));
  }

  facets(spaceId: string): Observable<Facets> {
    return this.http.get<Facets>(`${this.base}/spaces/${spaceId}/facets`);
  }

  /** Sus objetos no se borran: quedan sin categoría. */
  deleteCategory(spaceId: string, name: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/spaces/${spaceId}/categories`, {
      params: { name },
    });
  }

  get(id: string): Observable<Item> {
    return this.http.get<Item>(`${this.base}/items/${encodeURIComponent(id)}`);
  }

  create(spaceId: string, input: ItemInput): Observable<Item> {
    return this.http.post<Item>(`${this.base}/spaces/${spaceId}/items`, input);
  }

  /** Envía la versión que se editó: si otra persona guardó antes, la API responde 412. */
  update(item: Item, input: ItemInput): Observable<Item> {
    return this.http.put<Item>(`${this.base}/items/${item.id}`, input, {
      headers: { 'If-Match': `"${item.version}"` },
    });
  }

  adjustQuantity(item: Item, delta: number): Observable<Item> {
    return this.http.post<Item>(`${this.base}/items/${item.id}/quantity`, { delta });
  }

  /** Una dirección `data:` en JPEG. La del catálogo no quita la que ya tenga. */
  putPhoto(itemId: string, picture: string, fromCatalog = false): Observable<Item> {
    const form = new FormData();
    form.append('file', toBlob(picture), 'foto.jpg');
    form.append('fromCatalog', String(fromCatalog));
    return this.http.put<Item>(`${this.base}/items/${itemId}/photo`, form);
  }

  removePhoto(itemId: string): Observable<Item> {
    return this.http.delete<Item>(`${this.base}/items/${itemId}/photo`);
  }

  photo(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/photos/${id}`, { responseType: 'blob' });
  }

  delete(item: Item): Observable<void> {
    return this.http.delete<void>(`${this.base}/items/${item.id}`);
  }
}
