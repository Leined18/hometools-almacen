import { fold } from './pictogram';

interface Line {
  name: string;
  amount: string;
  total: string;
}

const wordsOf = (text: string): string[] => fold(text).match(/[a-z0-9]{3,}/g) ?? [];

/**
 * Cuánto se parece lo que pone un tique al nombre de un producto. Los tiques abrevian («LECHE SEMI HDA»): una palabra
 * cuenta si es el principio de una de las otras. La primera, que dice qué es, tiene que estar.
 */
function likeness(printed: string, name: string): number {
  const [first, ...rest] = wordsOf(printed);
  const words = wordsOf(name);
  const has = (word: string) => words.some((w) => w.startsWith(word) || word.startsWith(w));
  return first && has(first) ? 1 + rest.filter(has).length : 0;
}

/**
 * Junta lo escaneado con lo que pone el tique: el producto ya tiene su nombre y su código, y el tique, cuántos se
 * compraron y a cuánto. Lo que no se reconoce se añade aparte: es mejor ver dos líneas que perder una compra.
 */
export function withReceipt<T extends Line>(scanned: readonly T[], printed: readonly T[]): T[] {
  const merged = [...scanned];
  const taken = new Set<number>();
  for (const line of printed) {
    const [best] = scanned
      .map((row, index) => ({ index, likeness: likeness(line.name, row.name) }))
      .filter(({ index, likeness }) => likeness > 0 && !taken.has(index))
      .sort((a, b) => b.likeness - a.likeness);
    if (best) {
      taken.add(best.index);
      merged[best.index] = { ...merged[best.index], amount: line.amount, total: line.total };
    } else {
      merged.push(line);
    }
  }
  return merged;
}
