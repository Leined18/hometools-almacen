import { BudgetShare } from './budget.api';
import { Facets } from './items.api';
import { Place } from './spaces.api';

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
  /** Cómo se ve; `null` en lo que está sin colocar. */
  place: Place | null;
  /** Su parte del presupuesto, si la tiene. */
  share: BudgetShare | null;
}

/** Los lugares, también los vacíos, y al final lo que está sin colocar, que siempre tiene su caja. */
export function boxesOf(
  { locations, shelves }: Pick<Facets, 'locations' | 'shelves'>,
  places: readonly Place[] = [],
  shares: readonly BudgetShare[] = [],
): Box[] {
  const box = (name: string | null): Box => {
    const inside = shelves.filter((shelf) => shelf.location === name);
    const place = places.find((other) => other.name === name) ?? null;
    return {
      name,
      items: inside.reduce((sum, shelf) => sum + shelf.items, 0),
      sections: inside
        .map(({ category, items }) => ({ name: category, items }))
        .sort((a, b) =>
          a.name && b.name ? a.name.localeCompare(b.name, 'es') : a.name ? -1 : b.name ? 1 : 0,
        ),
      place,
      share: (place && shares.find((share) => share.placeId === place.id)) ?? null,
    };
  };
  return [...locations.map(box), box(null)];
}

export const countLabel = (items: number): string =>
  `${items} ${items === 1 ? 'objeto' : 'objetos'}`;
