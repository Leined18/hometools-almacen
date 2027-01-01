import { labelsToPick, labelsUsed, listInfo } from './lists';
import { ShoppingEntry } from './shopping.api';

const entry = (list: string, category: string | null, ...tags: string[]) =>
  ({ list, category, tags }) as ShoppingEntry;

describe('lists', () => {
  const clothes = listInfo({ code: 'CLOTHES', name: 'Ropa', icon: 'shirt', usual: false }, 'HOME');

  it('knows what suits a proposed list, whatever its name is now', () => {
    const renamed = { code: 'CLOTHES', name: 'Rebajas', icon: 'gift', usual: false };
    expect(listInfo(renamed, 'HOME')).toMatchObject({
      name: 'Rebajas',
      icon: 'gift',
      detail: 'Talla y color',
    });
  });

  it('has something to say about an invented list, even with an unknown icon', () => {
    const own = listInfo({ code: 'a-b', name: 'Fiesta', icon: 'globo', usual: false }, 'HOME');
    expect(own).toMatchObject({ id: 'a-b', name: 'Fiesta', icon: 'basket', categories: [] });
  });

  it('shows only the labels in use, main or not, and how many have each', () => {
    const entries = [entry('X', 'Comida', 'oferta'), entry('X', 'comida'), entry('X', null)];
    expect(labelsUsed(entries)).toEqual([
      { name: 'Comida', count: 2 },
      { name: 'oferta', count: 1 },
    ]);
  });

  it('offers the ones used in that list, and the proposed ones only until there are some', () => {
    const others = [entry('GROCERIES', 'Comida')];
    expect(labelsToPick(clothes, others)).toContain('Pantalones');
    expect(labelsToPick(clothes, [...others, entry('CLOTHES', 'Disfraces')])).toEqual([
      'Disfraces',
    ]);
  });
});
