import { fold } from './pictogram';
import { ShoppingEntry } from './shopping.api';

/**
 * En qué momento del recorrido se coge cada cosa: 0 al entrar, 1 al salir. Se guarda por nombre y por categoría, así lo
 * nuevo cae cerca de lo que se le parece.
 */
export type Aisles = Record<string, number>;

type Product = Pick<ShoppingEntry, 'name' | 'category'>;

/** Con menos no se sabe por dónde se fue. */
const ENOUGH = 3;
/** Cuánto pesa la última visita frente a las de antes: la tienda puede cambiar las cosas de sitio. */
const FRESH = 0.5;

const nameKey = ({ name }: Product) => `n:${fold(name).trim()}`;
const categoryKey = ({ category }: Product) => `c:${fold(category ?? '').trim()}`;

/** Aprende del orden en que se han ido marcando. */
export function learn(aisles: Aisles, ticked: Product[]): Aisles {
  if (ticked.length < ENOUGH) return aisles;
  const seen = new Map<string, number[]>();
  ticked.forEach((product, i) => {
    const position = i / (ticked.length - 1);
    for (const key of [nameKey(product), categoryKey(product)]) {
      seen.set(key, [...(seen.get(key) ?? []), position]);
    }
  });
  const learned = { ...aisles };
  for (const [key, positions] of seen) {
    const now = positions.reduce((sum, p) => sum + p, 0) / positions.length;
    learned[key] = key in aisles ? aisles[key] * (1 - FRESH) + now * FRESH : now;
  }
  return learned;
}

/** Por donde se pasa. Lo que no se sabe va al final, cada categoría junta. */
export function inWalkingOrder<T extends Product>(entries: T[], aisles: Aisles): T[] {
  const position = (entry: T) => aisles[nameKey(entry)] ?? aisles[categoryKey(entry)] ?? 2;
  return [...entries].sort(
    (a, b) =>
      position(a) - position(b) ||
      (a.category ?? '\uffff').localeCompare(b.category ?? '\uffff', 'es') ||
      a.name.localeCompare(b.name, 'es'),
  );
}
