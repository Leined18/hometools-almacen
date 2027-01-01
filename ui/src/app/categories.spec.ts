import { asKnown, categoriesToPick, groupByCategory, labelsOf, placesToPick } from './categories';

describe('categories', () => {
  it('offers the usual ones of each kind of space only until there are some', () => {
    expect(categoriesToPick([], 'HOME')).toContain('Comida');
    expect(categoriesToPick([], 'BUSINESS')).toContain('Materias primas');
    expect(categoriesToPick(['Mascotas'], 'HOME')).toEqual(['Mascotas']);
  });

  it('puts every label in use together, once each', () => {
    const labels = labelsOf({ categories: ['Ropa', 'Comida'], tags: ['nivel1', 'comida'] });
    expect(labels).toEqual(['Comida', 'nivel1', 'Ropa']);
  });

  it('suggests places only until there are some', () => {
    expect(placesToPick([], 'HOME')).toContain('Despensa');
    expect(placesToPick([], 'BUSINESS')).toContain('Oficina');
    expect(placesToPick(['Sótano'], 'BUSINESS')).toEqual(['Sótano']);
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
