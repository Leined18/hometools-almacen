import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Aisles, learn } from './aisles';
import { usualPurchase } from './shopping-list';
import { ShoppingApi, ShoppingEntry } from './shopping.api';
import { readStoredJson, writeStored } from './stored';

const CART = 'almacen.carro.';
const CHOSEN = 'almacen.elegido.';
const QUEUE = 'almacen.comprado.';
const AISLES = 'almacen.recorrido.';

/**
 * Lo que se marca en la tienda, que puede no tener cobertura. Todo se apunta primero en este dispositivo: el carro, lo
 * comprado que aún no ha llegado al servidor y el recorrido aprendido.
 */
@Injectable({ providedIn: 'root' })
export class StoreTrips {
  private readonly api = inject(ShoppingApi);
  private sending = false;
  /** Comprado, pero sin llegar todavía al servidor. */
  readonly waiting = signal<ShoppingEntry[]>([]);

  /** Los que ya están en el carro, en el orden en que se cogieron. */
  cart(spaceId: string): string[] {
    return readStoredJson<string[]>(CART + spaceId, []);
  }

  keepCart(spaceId: string, ids: string[]): void {
    writeStored(CART + spaceId, ids.length ? JSON.stringify(ids) : null);
  }

  /** Lo que se ha marcado para comprar ahora, de cualquier lista. */
  chosen(spaceId: string): string[] {
    return readStoredJson<string[]>(CHOSEN + spaceId, []);
  }

  keepChosen(spaceId: string, ids: string[]): void {
    writeStored(CHOSEN + spaceId, ids.length ? JSON.stringify(ids) : null);
  }

  aisles(spaceId: string): Aisles {
    return readStoredJson<Aisles>(AISLES + spaceId, {});
  }

  /** Vuelve a leer lo que falta por enviar de un espacio. */
  load(spaceId: string): void {
    this.waiting.set(readStoredJson<ShoppingEntry[]>(QUEUE + spaceId, []));
  }

  /** Da por comprado lo del carro y aprende por dónde se ha pasado. */
  finish(spaceId: string, bought: ShoppingEntry[]): void {
    writeStored(AISLES + spaceId, JSON.stringify(learn(this.aisles(spaceId), bought)));
    this.keepCart(spaceId, []);
    this.buy(spaceId, bought);
  }

  /** Da algo por comprado, a lo que ponía la lista. Llega al servidor con {@link send}. */
  buy(spaceId: string, bought: ShoppingEntry[]): void {
    this.keep(spaceId, [...this.waiting(), ...bought]);
  }

  /**
   * Envía lo que falta, de uno en uno. Repetirlo no compra dos veces: lo ya comprado deja de estar en la lista y el
   * servidor contesta que no existe.
   *
   * @returns lo que el servidor no ha aceptado, que sigue en la lista
   */
  async send(spaceId: string): Promise<ShoppingEntry[]> {
    if (this.sending) return [];
    this.sending = true;
    const rejected: ShoppingEntry[] = [];
    try {
      for (const entry of this.waiting()) {
        try {
          await firstValueFrom(this.api.purchase(entry, usualPurchase(entry)));
        } catch (error) {
          const status = error instanceof HttpErrorResponse ? error.status : 0;
          // Sin cobertura, sin sesión o con el servidor parado: se queda para luego.
          if (status === 0 || status === 401 || status === 429 || status >= 500) break;
          if (status !== 404) rejected.push(entry);
        }
        this.keep(
          spaceId,
          this.waiting().filter(({ id }) => id !== entry.id),
        );
      }
    } finally {
      this.sending = false;
    }
    return rejected;
  }

  private keep(spaceId: string, entries: ShoppingEntry[]): void {
    this.waiting.set(entries);
    writeStored(QUEUE + spaceId, entries.length ? JSON.stringify(entries) : null);
  }
}
