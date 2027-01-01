import { labelsIn } from './lists';
import { sameText } from './pictogram';
import { Priority, PurchaseInput, ShoppingEntry, ShoppingInput } from './shopping.api';

export type ShoppingOrder = 'category' | 'place' | 'priority' | 'date' | 'price';

export interface ShoppingFilter {
  /** El código de la lista. */
  list: string;
  later: boolean;
  /** `null` = todos; '' = sin lugar. */
  location: string | null;
  /** Una etiqueta cualquiera. */
  category: string;
  order: ShoppingOrder;
}

export interface ShoppingGroup {
  /** `null` cuando la lista va seguida. */
  title: string | null;
  entries: ShoppingEntry[];
}

const PRIORITY: Record<Priority, number> = { HIGH: 0, NORMAL: 1, LOW: 2 };

const byName = (a: ShoppingEntry, b: ShoppingEntry) => a.name.localeCompare(b.name, 'es');
const byPriority = (a: ShoppingEntry, b: ShoppingEntry) =>
  PRIORITY[a.priority] - PRIORITY[b.priority];
/** Sin fecha, al final. Las fechas AAAA-MM-DD se ordenan como texto. */
const byDate = (a: ShoppingEntry, b: ShoppingEntry) =>
  (a.neededBy ?? '9').localeCompare(b.neededBy ?? '9');
/** De más barato a más caro; sin precio, al final. */
const byPrice = (a: ShoppingEntry, b: ShoppingEntry) =>
  a.estimate === b.estimate ? 0 : (a.estimate ?? Infinity) - (b.estimate ?? Infinity);

const ORDERS: Record<ShoppingOrder, ((a: ShoppingEntry, b: ShoppingEntry) => number)[]> = {
  category: [byPriority, byDate, byName],
  place: [byPriority, byDate, byName],
  priority: [byPriority, byDate, byName],
  date: [byDate, byPriority, byName],
  price: [byPrice, byPriority, byName],
};

export function filterEntries(entries: ShoppingEntry[], filter: ShoppingFilter): ShoppingEntry[] {
  return entries.filter(
    (entry) =>
      entry.list === filter.list &&
      entry.later === filter.later &&
      (filter.location === null || (entry.location ?? '') === filter.location) &&
      (!filter.category || labelsIn(entry).some((label) => sameText(label, filter.category))),
  );
}

export function groupEntries(entries: ShoppingEntry[], order: ShoppingOrder): ShoppingGroup[] {
  const sorted = [...entries].sort((a, b) => {
    for (const compare of ORDERS[order]) {
      const result = compare(a, b);
      if (result) return result;
    }
    return 0;
  });
  if (order !== 'place' && order !== 'category') {
    return sorted.length ? [{ title: null, entries: sorted }] : [];
  }
  const [of, none] =
    order === 'place'
      ? [(entry: ShoppingEntry) => entry.location, 'Sin lugar']
      : [(entry: ShoppingEntry) => entry.category, 'Sin categoría'];
  const groups = new Map<string, ShoppingEntry[]>();
  for (const entry of sorted) {
    const title = of(entry) ?? '';
    groups.set(title, [...(groups.get(title) ?? []), entry]);
  }
  return [...groups]
    .sort(([a], [b]) => (a && b ? a.localeCompare(b, 'es') : a ? -1 : 1))
    .map(([title, items]) => ({ title: title || none, entries: items }));
}

/** Los datos que se pueden cambiar de lo apuntado, para guardarlo de nuevo con otro precio. */
export function repriced(entry: ShoppingEntry, price: number | null): ShoppingInput {
  const { name, category, tags, location, quantity, unit, priority, neededBy, later } = entry;
  const { list, detail } = entry;
  return {
    ...{ name, category, tags, location, quantity, unit, priority, neededBy, later, list, detail },
    price,
  };
}

/** Lo normal al comprar algo: lo que ponía la lista, a lo que se esperaba que costara y donde se guarda siempre. */
export function usualPurchase({ quantity, estimate, location }: ShoppingEntry): PurchaseInput {
  return { quantity, total: estimate, location, expiresOn: null };
}

/** Lo que suma la lista y cuántas cosas faltan por contar porque no tienen precio. */
export function totalOf(entries: ShoppingEntry[]): { amount: number; unpriced: number } {
  const cents = entries.reduce((sum, e) => sum + Math.round((e.estimate ?? 0) * 100), 0);
  return { amount: cents / 100, unpriced: entries.filter((e) => e.estimate === null).length };
}

/** Hoy en la zona horaria de la persona, AAAA-MM-DD. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
