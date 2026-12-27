import { asKnown, categoriesToPick, groupByCategory } from './categories';

describe('categories', () => {
  it('offers the used ones first and the usual ones of a home without repeating', () => {
    expect(categoriesToPick(['comida', 'Mascotas'], 'HOME')).toEqual([
      'comida',
      'Mascotas',
      'Limpieza',
      'Higiene personal',
      'Ropa',
    ]);
    expect(categoriesToPick(['Oficina'], 'BUSINESS')).toEqual(['Oficina']);
  });

  it('keeps the spelling already in use', () => {
    expect(asKnown(' BEBÉ ', ['Bebe'])).toBe('Bebe');
    expect(asKnown(' Mascotas ', ['Bebe'])).toBe('Mascotas');
    expect(asKnown('  ', ['Bebe'])).toBeNull();
  });

  it('groups what comes in order', () => {
    const item = (name: string, category: string | null) => ({ name, category });
    const groups = groupByCategory([item('Pan', 'Comida'), item('Sal', 'Comida'), item('X', null)]);
    expect(groups.map((g) => [g.category, g.items.length])).toEqual([
      ['Comida', 2],
      [null, 1],
    ]);
  });
});
