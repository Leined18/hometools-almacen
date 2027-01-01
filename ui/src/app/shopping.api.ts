import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Item, PageOf, PhotoRef } from './items.api';
import { MeasureUnit } from './units';

export type Priority = 'HIGH' | 'NORMAL' | 'LOW';

/** Una lista de compras del espacio. Su código es el de su plantilla (ver lists.ts) o, si es inventada, uno propio. */
export interface SpaceList {
  code: string;
  name: string;
  icon: string;
  /** La principal: siempre está. */
  usual: boolean;
}

export interface ShoppingInput {
  name: string;
  /** La etiqueta principal: la que agrupa. */
  category: string | null;
  /** Las demás etiquetas. */
  tags: string[];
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
  /** El código de su lista. */
  list: string;
  /** Talla, medidas o modelo. */
  detail: string | null;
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

/** Una línea de un tique. */
export interface BoughtLine {
  name: string;
  quantity: number;
  unit: MeasureUnit;
  /** Lo pagado por la línea entera. */
  total: number | null;
  /** Se paga, pero no se guarda en el almacén. */
  service: boolean;
  /** Vacíos: los que ya tenga el objeto. */
  category: string | null;
  location: string | null;
  /** Su código de barras, si se leyó: la próxima vez se reconoce. */
  barcode: string | null;
}

export interface RecordInput {
  /** Dónde se compró. */
  merchant: string | null;
  /** AAAA-MM-DD. */
  purchasedOn: string;
  /** Cuenta en el presupuesto de su mes. */
  counted: boolean;
  /** Se suma a lo que hay. Sin contar en el presupuesto, es lo que ya se tenía. */
  stocked: boolean;
  lines: BoughtLine[];
  /** Huella del código del tique, si se leyó. */
  code: string | null;
}

/** Lo que se sabe de un código de barras. */
export interface ScannedProduct {
  name: string | null;
  unit: MeasureUnit;
  category: string | null;
  location: string | null;
  /** Lo que costó la última vez, por unidad, kilo o litro. */
  price: number | null;
  /** La que ya tiene guardada. */
  photo: PhotoRef | null;
  /** La del catálogo público, en JPEG y base64, si no tiene ninguna guardada. */
  catalogPhoto: string | null;
  /** Ya se guardó antes en este espacio. */
  known: boolean;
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
  /** Falso si es solo una referencia y no cuenta en el presupuesto. */
  counted: boolean;
  /** Es un servicio: no tiene objeto. */
  service: boolean;
  /** El comercio, si se sabe. */
  merchant: string | null;
}

/** Cliente de la API de compras. */
@Injectable({ providedIn: 'root' })
export class ShoppingApi {
  private readonly http = inject(HttpClient);
  private readonly base = 'api/v1';

  lists(spaceId: string): Observable<SpaceList[]> {
    return this.http.get<SpaceList[]>(`${this.base}/spaces/${spaceId}/lists`);
  }

  /** @param list con `template`, la de esa plantilla */
  addList(
    spaceId: string,
    list: { name: string; icon: string; template?: string },
  ): Observable<SpaceList> {
    return this.http.post<SpaceList>(`${this.base}/spaces/${spaceId}/lists`, list);
  }

  editList(
    spaceId: string,
    code: string,
    list: { name: string; icon: string },
  ): Observable<SpaceList> {
    return this.http.put<SpaceList>(`${this.base}/spaces/${spaceId}/lists/${code}`, list);
  }

  /** Lo que tenga apuntado pasa a la principal. */
  removeList(spaceId: string, code: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/spaces/${spaceId}/lists/${code}`);
  }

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

  /** Apunta un tique entero, todo o nada. */
  record(spaceId: string, input: RecordInput): Observable<Purchase[]> {
    return this.http.post<Purchase[]>(`${this.base}/spaces/${spaceId}/purchases`, input);
  }

  /** Lo que ya se apuntó del tique con esa huella; vacío si es nuevo. */
  scanned(spaceId: string, code: string): Observable<Purchase[]> {
    const params = new HttpParams().set('code', code);
    return this.http.get<Purchase[]>(`${this.base}/spaces/${spaceId}/purchases/scanned`, {
      params,
    });
  }

  /** Qué producto es un código de barras. */
  identify(spaceId: string, barcode: string): Observable<ScannedProduct> {
    return this.http.get<ScannedProduct>(`${this.base}/spaces/${spaceId}/barcodes/${barcode}`);
  }

  /** Corrige lo que se pagó; no cambia el precio del objeto. */
  correctTotal(purchase: Purchase, total: number | null): Observable<Purchase> {
    return this.http.put<Purchase>(`${this.base}/purchases/${purchase.id}/total`, { total });
  }

  /** @param cleared lo que se ha quitado de la vista, en vez de lo que se ve */
  history(spaceId: string, page: number, cleared = false): Observable<PageOf<Purchase>> {
    const params = new HttpParams().set('page', page).set('cleared', cleared);
    return this.http.get<PageOf<Purchase>>(`${this.base}/spaces/${spaceId}/purchases`, { params });
  }

  /** Quita una compra de la vista o la devuelve. Sigue contando en el presupuesto. */
  clear(purchase: Purchase, cleared: boolean): Observable<void> {
    return this.http.put<void>(`${this.base}/purchases/${purchase.id}/cleared`, { cleared });
  }

  clearAll(spaceId: string, cleared: boolean): Observable<void> {
    return this.http.put<void>(`${this.base}/spaces/${spaceId}/purchases/cleared`, { cleared });
  }
}
