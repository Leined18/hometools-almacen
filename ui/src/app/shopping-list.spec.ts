import { ShoppingEntry } from './shopping.api';
import { filterEntries, groupEntries, today, totalOf } from './shopping-list';

function entry(name: string, change: Partial<ShoppingEntry> = {}): ShoppingEntry {
  return {
    id: name,
    itemId: null,
    name,
    category: null,
    tags: [],
    location: null,
    quantity: 1,
    unit: 'UNIT',
    price: null,
    estimate: null,
    priority: 'NORMAL',
    neededBy: null,
    later: false,
    list: 'GROCERIES',
    detail: null,
    automatic: false,
    createdAt: '',
    version: 0,
    ...change,
  };
}

const LIST = [
  entry('Pan', { location: 'Cocina', estimate: 1.1, neededBy: '2027-01-02' }),
  entry('Jabón', { location: 'Baño', estimate: 2.2, category: 'Higiene' }),
  entry('Leche', { location: 'Cocina', estimate: 0.1, priority: 'HIGH' }),
  entry('Bombilla', { neededBy: '2026-12-30' }),
  entry('Sofá', { later: true, estimate: 500 }),
];
const THIS_MONTH = LIST.slice(0, 4);
const names = (entries: ShoppingEntry[]) => entries.map((e) => e.name);

describe('shopping list', () => {
  it('filters by place, category and month', () => {
    const all = {
      list: 'GROCERIES',
      later: false,
      location: null,
      category: '',
      order: 'place' as const,
    };
    expect(names(filterEntries(LIST, all))).toEqual(['Pan', 'Jabón', 'Leche', 'Bombilla']);
    expect(names(filterEntries(LIST, { ...all, location: 'Cocina' }))).toEqual(['Pan', 'Leche']);
    expect(names(filterEntries(LIST, { ...all, location: '' }))).toEqual(['Bombilla']);
    expect(names(filterEntries(LIST, { ...all, category: 'Higiene' }))).toEqual(['Jabón']);
    expect(names(filterEntries(LIST, { ...all, later: true }))).toEqual(['Sofá']);
  });

  it('keeps each list apart', () => {
    const entries = [...LIST, entry('Botas', { list: 'CLOTHES', category: 'Calzado' })];
    const all = { later: false, location: null, category: '', order: 'place' as const };
    expect(names(filterEntries(entries, { ...all, list: 'CLOTHES' }))).toEqual(['Botas']);
    expect(filterEntries(entries, { ...all, list: 'GROCERIES' })).toHaveLength(4);
  });

  it('makes one list per place, with the urgent first and the unplaced last', () => {
    expect(groupEntries(THIS_MONTH, 'place').map((g) => [g.title, ...names(g.entries)])).toEqual([
      ['Baño', 'Jabón'],
      ['Cocina', 'Leche', 'Pan'],
      ['Sin lugar', 'Bombilla'],
    ]);
  });

  it('makes one list per category, with what has none at the end', () => {
    expect(groupEntries(THIS_MONTH, 'category').map((g) => [g.title, ...names(g.entries)])).toEqual(
      [
        ['Higiene', 'Jabón'],
        ['Sin categoría', 'Leche', 'Bombilla', 'Pan'],
      ],
    );
  });

  it('orders by priority, date and price, leaving the unknown for the end', () => {
    const order = (by: 'priority' | 'date' | 'price') =>
      names(groupEntries(THIS_MONTH, by)[0].entries);
    expect(order('priority')).toEqual(['Leche', 'Bombilla', 'Pan', 'Jabón']);
    expect(order('date')).toEqual(['Bombilla', 'Pan', 'Leche', 'Jabón']);
    expect(order('price')).toEqual(['Leche', 'Pan', 'Jabón', 'Bombilla']);
    expect(groupEntries([], 'price')).toEqual([]);
  });

  it('adds up without rounding noise and says what has no price', () => {
    expect(totalOf(THIS_MONTH)).toEqual({ amount: 3.4, unpriced: 1 });
  });

  it('knows today in local time', () => {
    expect(today(new Date(2027, 0, 5, 0, 30))).toBe('2027-01-05');
  });
});
