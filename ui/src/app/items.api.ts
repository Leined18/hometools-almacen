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
  /** La etiqueta principal: la que agrupa. */
  category: string | null;
  /** Las demás etiquetas. */
  tags: string[];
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

/** Dónde se guarda algo y de qué clase es. */
export type Where = Pick<ItemInput, 'category' | 'location'>;

export interface ItemQuery {
  q: string;
  /** Una etiqueta cualquiera, sea la principal o no. */
  category: string;
  location: string;
  /** Solo lo que no tiene lugar. */
  unplaced: boolean;
  /** Solo lo que no tiene categoría. */
  uncategorized: boolean;
  low: boolean;
  /** Lo que caduca pronto o ya caducó, primero lo más urgente. */
  expiring: boolean;
  page: number;
  size: number;
}

/** Todo, desde el principio. */
export const EVERYTHING: ItemQuery = {
  q: '',
  category: '',
  location: '',
  unplaced: false,
  uncategorized: false,
  low: false,
  expiring: false,
  page: 0,
  size: 24,
};

/** Categorías en uso y lugares del espacio, para los filtros y las sugerencias. */
export interface Facets {
  categories: string[];
  /** Las demás etiquetas en uso. */
  tags: string[];
  locations: string[];
  lowCount: number;
  expiringCount: number;
  /** Lo que vale lo que hay, sin lo que no tiene precio. */
  stockValue: number;
  unpricedCount: number;
  /** Cuántos objetos hay de cada categoría en cada lugar. `null`: sin colocar o sin categoría. */
  shelves: { location: string | null; category: string | null; items: number }[];
}

export const NO_FACETS: Facets = {
  categories: [],
  tags: [],
  locations: [],
  lowCount: 0,
  expiringCount: 0,
  stockValue: 0,
  unpricedCount: 0,
  shelves: [],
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
    for (const key of ['unplaced', 'uncategorized', 'low', 'expiring'] as const) {
      if (query[key]) {
        params = params.set(key, true);
      }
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

  /** Lo cambia de lugar o de categoría y deja lo demás como estaba. */
  move(item: Item, where: Where): Observable<Item> {
    const { name, tags, notes, quantity, unit, minQuantity, price, customValues, expiries } = item;
    const kept = { name, tags, notes, quantity, unit, minQuantity, price, customValues, expiries };
    return this.update(item, { ...kept, ...where });
  }

  /** Lo que falta por repasar esta semana. */
  checks(spaceId: string): Observable<Item[]> {
    return this.http.get<Item[]>(`${this.base}/spaces/${spaceId}/checks`);
  }

  /** @param quantity cuánto queda; `null` si no se sabe */
  answerCheck(itemId: string, quantity: number | null): Observable<Item> {
    return this.http.post<Item>(`${this.base}/items/${itemId}/check`, { quantity });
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
