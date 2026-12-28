import { contextOf } from './context';
import { sameText } from './pictogram';
import { SpaceKind } from './spaces.api';

/** Las que ya se han usado y las habituales de su clase de espacio que falten. */
export function categoriesToPick(used: string[], kind: SpaceKind): string[] {
  return [
    ...used,
    ...contextOf(kind).categories.filter((name) => !used.some((other) => sameText(other, name))),
  ];
}

/** Los que ya hay; si no hay ninguno, los habituales. Se crean al usarlos. */
export function placesToPick(used: string[], kind: SpaceKind): string[] {
  return used.length > 0 ? used : [...contextOf(kind).places];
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
