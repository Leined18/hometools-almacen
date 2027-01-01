import { BudgetShare } from './budget.api';
import { boxesOf } from './shelves';

describe('boxesOf', () => {
  it('has a box for each place, even empty, and one for what has none', () => {
    const boxes = boxesOf({
      locations: ['Baño', 'Cocina'],
      shelves: [
        { location: 'Cocina', category: null, items: 1 },
        { location: 'Cocina', category: 'Vajilla', items: 2 },
        { location: 'Cocina', category: 'Comida', items: 4 },
        { location: null, category: 'Ropa', items: 3 },
      ],
    });
    expect(boxes.map(({ name, items }) => [name, items])).toEqual([
      ['Baño', 0],
      ['Cocina', 7],
      [null, 3],
    ]);
    expect(boxes[1].sections.map(({ name }) => name)).toEqual(['Comida', 'Vajilla', null]);
  });

  it('always keeps a box for what has no place, and shows how each one looks and what it has', () => {
    const place = { id: 'p1', name: 'Baño', picture: 'DRAWER', photoId: null, photos: [] } as const;
    const share = { placeId: 'p1', percentage: 15, disposable: 48 } as BudgetShare;
    const [bathroom, unplaced] = boxesOf(
      { locations: ['Baño'], shelves: [] },
      [{ ...place, photos: [] }],
      [{ placeId: null } as BudgetShare, share],
    );
    expect(bathroom.place?.picture).toBe('DRAWER');
    expect(bathroom.share).toBe(share);
    expect(unplaced).toMatchObject({ name: null, items: 0, place: null, share: null });
  });
});
