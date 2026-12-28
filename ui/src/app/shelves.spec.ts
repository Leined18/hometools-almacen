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

  it('does not offer a box for what has no place if everything has one', () => {
    expect(boxesOf({ locations: ['Baño'], shelves: [] })).toHaveLength(1);
  });
});
