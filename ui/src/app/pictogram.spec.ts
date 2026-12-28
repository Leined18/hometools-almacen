import { pictogramFor, toneOf } from './pictogram';

describe('pictogramFor', () => {
  it('ignores accents and capitals', () => {
    expect(pictogramFor('BAÑO')).toBe('bath');
    expect(pictogramFor('Café molido')).toBe('cup');
  });

  it('uses the first text that says something', () => {
    expect(pictogramFor('Herramientas', 'Cocina')).toBe('tool');
    expect(pictogramFor('Varios', 'Cocina')).toBe('food');
    expect(pictogramFor('Aceite de oliva')).toBe('food');
    expect(pictogramFor('Pasta de dientes')).toBe('bath');
  });

  it('does not find words inside other words', () => {
    expect(pictogramFor('Pantalla')).toBe('box');
    expect(pictogramFor('Martes')).toBe('box');
  });

  it('falls back to a box', () => {
    expect(pictogramFor(null, undefined, '')).toBe('box');
  });
});

describe('toneOf', () => {
  it('is stable and within range', () => {
    expect(toneOf('Cocina', 6)).toBe(toneOf('cocina', 6));
    for (const text of ['', 'a', 'Garaje', '3f0c…']) {
      expect(toneOf(text, 6)).toBeGreaterThanOrEqual(0);
      expect(toneOf(text, 6)).toBeLessThan(6);
    }
  });
});
