import { inWalkingOrder, learn } from './aisles';

const product = (name: string, category: string | null = null) => ({ name, category });
const names = (list: { name: string }[]) => list.map(({ name }) => name);

describe('aisles', () => {
  const [bread, milk, apple] = [
    product('Pan', 'Panadería'),
    product('Leche', 'Lácteos'),
    product('Manzana', 'Fruta'),
  ];

  it('keeps each category together until it knows the shop', () => {
    const list = [product('Sal'), milk, product('Yogur', 'Lácteos'), apple];
    expect(names(inWalkingOrder(list, {}))).toEqual(['Manzana', 'Leche', 'Yogur', 'Sal']);
  });

  it('follows the order in which things were ticked, and puts what is new next to its category', () => {
    const aisles = learn({}, [apple, bread, milk]);
    const pear = product('Pera', 'Fruta');
    expect(names(inWalkingOrder([milk, bread, product('Pilas'), pear, apple], aisles))).toEqual([
      'Manzana',
      'Pera',
      'Pan',
      'Leche',
      'Pilas',
    ]);
  });

  it('adapts when the shop changes and ignores visits that say nothing', () => {
    let aisles = learn({}, [apple, bread, milk]);
    expect(learn(aisles, [milk, apple])).toBe(aisles);
    aisles = learn(learn(aisles, [milk, bread, apple]), [milk, bread, apple]);
    expect(names(inWalkingOrder([apple, bread, milk], aisles))).toEqual([
      'Leche',
      'Pan',
      'Manzana',
    ]);
  });
});
