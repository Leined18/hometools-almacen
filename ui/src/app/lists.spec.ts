import { classesOf } from './lists';
import { ShoppingEntry } from './shopping.api';

const entry = (list: string, category: string) => ({ list, category }) as ShoppingEntry;

describe('classesOf', () => {
  it('offers what suits each list, plus what is already used in it', () => {
    const entries = [
      entry('CLOTHES', 'Disfraces'),
      entry('CLOTHES', 'calzado'),
      entry('OTHER', 'Arte'),
    ];
    const clothes = classesOf('CLOTHES', 'HOME', entries, ['Congelados']);
    expect(clothes).toContain('Disfraces');
    expect(clothes.filter((name) => name.toLowerCase() === 'calzado')).toEqual(['Calzado']);
    expect(clothes).not.toContain('Arte');
    expect(clothes).not.toContain('Congelados');
  });

  it('keeps the classes of other lists out of the groceries', () => {
    expect(classesOf('GROCERIES', 'HOME', [], ['Congelados', 'Calzado', 'comida'])).toEqual([
      'Comida',
      'Limpieza',
      'Higiene personal',
      'Congelados',
    ]);
    expect(classesOf('GROCERIES', 'BUSINESS', [])).toEqual([]);
  });
});
