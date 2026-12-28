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
    const stocked = ['Congelados', 'Calzado', 'comida', 'limpieza'];
    const groceries = classesOf('GROCERIES', 'HOME', [], stocked);
    expect(groceries).toContain('Sartenes y ollas');
    expect(groceries.at(-1)).toBe('Congelados');
    expect(groceries.filter((name) => /calzado|limpieza/i.test(name))).toEqual([]);
    expect(groceries.filter((name) => name.toLowerCase() === 'comida')).toEqual(['Comida']);
  });

  it('gives a business its own classes, and none of a home', () => {
    expect(classesOf('STOCK', 'BUSINESS', [], ['Obrador', 'papelería'])).toEqual([
      'Productos',
      'Materias primas',
      'Envases y embalaje',
      'Obrador',
    ]);
    expect(classesOf('OTHER', 'BUSINESS', [])).not.toContain('Mascotas');
    expect(classesOf('OTHER', 'HOME', [])).not.toContain('Publicidad');
  });
});
