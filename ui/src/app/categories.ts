import { sameText } from './pictogram';
import { SpaceKind } from './spaces.api';

/** Con las que empieza una casa: se ofrecen aunque aún no haya nada en ellas. */
const HOME_CATEGORIES = ['Comida', 'Limpieza', 'Higiene personal', 'Ropa'];

/** Las que ya se han usado y, en una casa, las habituales que falten. */
export function categoriesToPick(used: string[], kind: SpaceKind): string[] {
  const usual = kind === 'HOME' ? HOME_CATEGORIES : [];
  return [...used, ...usual.filter((name) => !used.some((other) => sameText(other, name)))];
}

/** «comida » es la misma que «Comida»: se queda como ya estaba escrita. */
export function asKnown(text: string, known: string[]): string | null {
  const value = text.trim();
  return known.find((name) => sameText(name, value)) ?? (value || null);
}

/** Agrupa seguidos los que ya vienen ordenados por categoría. */
export function groupByCategory<T extends { category: string | null }>(
  items: T[],
): { category: string | null; items: T[] }[] {
  const groups: { category: string | null; items: T[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.category === item.category) {
      last.items.push(item);
    } else {
      groups.push({ category: item.category, items: [item] });
    }
  }
  return groups;
}
