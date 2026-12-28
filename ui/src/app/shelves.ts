import { Facets } from './items.api';

/** Una categoría dentro de un lugar. */
export interface Section {
  /** `null`: sin categoría. */
  name: string | null;
  items: number;
}

/** Un lugar con lo que hay dentro. */
export interface Box {
  /** `null`: sin colocar. */
  name: string | null;
  items: number;
  sections: Section[];
}

/** Los lugares, también los vacíos, y al final lo que está sin colocar, si lo hay. */
export function boxesOf({ locations, shelves }: Pick<Facets, 'locations' | 'shelves'>): Box[] {
  const box = (name: string | null): Box => {
    const inside = shelves.filter((shelf) => shelf.location === name);
    return {
      name,
      items: inside.reduce((sum, shelf) => sum + shelf.items, 0),
      sections: inside
        .map(({ category, items }) => ({ name: category, items }))
        .sort((a, b) =>
          a.name && b.name ? a.name.localeCompare(b.name, 'es') : a.name ? -1 : b.name ? 1 : 0,
        ),
    };
  };
  const unplaced = box(null);
  return [...locations.map(box), ...(unplaced.items > 0 ? [unplaced] : [])];
}

export const countLabel = (items: number): string =>
  `${items} ${items === 1 ? 'objeto' : 'objetos'}`;
