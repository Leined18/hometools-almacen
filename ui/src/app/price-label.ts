/** Un trozo de la imagen, en píxeles. */
export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Las cifras de un precio, en orden: las de los euros y las dos de los céntimos. */
export interface PriceDigits {
  euros: Box[];
  cents: Box[];
}

/** Los trozos más grandes que se prueban como primera cifra: antes puede haber un logotipo o un marco. */
const TRIES = 12;

const width = (box: Box) => box.x1 - box.x0;
const height = (box: Box) => box.y1 - box.y0;

/**
 * Dónde está el precio en la foto de una etiqueta. Es lo más grande que tiene forma de precio: el de por kilo o litro
 * siempre va más pequeño. Vale con los céntimos detrás de una coma o más pequeños que los euros, y con letras claras u
 * oscuras. `null` si no se ve ninguno.
 */
export function digitsIn({ data, width: columns, height: rows }: ImageData): PriceDigits | null {
  const dark = darkIn(data);
  const shapes = [dark, dark.map((d) => 1 - d)].map((ink) =>
    shapesIn(ink, columns, rows).filter(
      // Lo que toca el borde es el fondo, no una cifra.
      (b) => b.x0 > 0 && b.y0 > 0 && b.x1 < columns && b.y1 < rows && height(b) >= rows * 0.02,
    ),
  );
  const starts = shapes
    .flatMap((all) => all.filter(isDigit).map((first) => ({ first, all })))
    .filter(({ first }) => height(first) >= rows * 0.1)
    .sort((a, b) => height(b.first) - height(a.first))
    .slice(0, TRIES);
  for (const { first, all } of starts) {
    const found = priceFrom(first, all);
    if (found) return found;
  }
  return null;
}

const isDigit = (box: Box) => width(box) < height(box) * 1.1;

/** El precio del que forma parte esa cifra de los euros, si lo hay. */
function priceFrom(big: Box, all: Box[]): PriceDigits | null {
  const size = height(big);
  // Lo que está a su altura, de izquierda a derecha.
  const row = all
    .filter((b) => b.y0 > big.y0 - size * 0.2 && b.y0 < big.y1 && b.y1 < big.y1 + size * 0.35)
    .sort((a, b) => a.x0 - b.x0);
  // La más alta puede ser cualquiera de las grandes: se retrocede hasta la primera.
  let first = big;
  for (const box of row.slice(0, row.indexOf(big)).reverse()) {
    // En medio puede estar la coma.
    if (first.x0 - box.x1 > size * 0.8) break;
    if (height(box) > size * 0.85 && isDigit(box)) first = box;
  }

  const euros: Box[] = [];
  const cents: Box[] = [];
  let comma = false;
  let end = first.x0;
  for (const box of row.slice(row.indexOf(first))) {
    if (cents.length === 2 || box.x0 - end > size * 0.5) break;
    const isSmall = height(box) < size * 0.85;
    // La coma está abajo y es baja; lo demás así de pequeño son motas.
    const isComma = box.y0 > big.y0 + size * 0.6 && box.y1 > big.y1 - size * 0.15;
    if (isComma || height(box) < size * 0.3) {
      if (isComma && euros.length > 0 && cents.length === 0) {
        comma = true;
        end = box.x1;
      }
      continue;
    }
    if (!isDigit(box)) return null;
    (comma || (isSmall && euros.length > 0) || cents.length > 0 ? cents : euros).push(box);
    end = box.x1;
  }
  const isPrice =
    euros.length >= 1 &&
    euros.length <= 3 &&
    cents.length === 2 &&
    Math.abs(height(cents[0]) - height(cents[1])) < height(cents[0]) * 0.2;
  return isPrice ? { euros, cents } : null;
}

/** Qué puntos son oscuros, al separar la imagen en dos tonos (Otsu). */
function darkIn(data: Uint8ClampedArray): Uint8Array {
  const gray = new Uint8Array(data.length / 4);
  const histogram = new Array<number>(256).fill(0);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    histogram[gray[i]]++;
  }
  const total = histogram.reduce((sum, count, level) => sum + count * level, 0);
  let [dark, darkSum, limit, spread] = [0, 0, 0, -1];
  for (let level = 0; level < 256; level++) {
    dark += histogram[level];
    darkSum += histogram[level] * level;
    const light = gray.length - dark;
    if (!dark || !light) continue;
    const between = dark * light * (darkSum / dark - (total - darkSum) / light) ** 2;
    if (between > spread) [spread, limit] = [between, level];
  }
  return gray.map((level) => (level <= limit ? 1 : 0));
}

/** Los trozos de tinta seguida; cada cifra es uno. Gasta `ink`. */
function shapesIn(ink: Uint8Array, columns: number, rows: number): Box[] {
  const shapes: Box[] = [];
  for (let start = 0; start < ink.length; start++) {
    if (!ink[start]) continue;
    const box = { x0: columns, x1: 0, y0: rows, y1: 0 };
    const pending = [start];
    ink[start] = 0;
    while (pending.length > 0) {
      const at = pending.pop()!;
      const x = at % columns;
      const y = (at - x) / columns;
      box.x0 = Math.min(box.x0, x);
      box.x1 = Math.max(box.x1, x + 1);
      box.y0 = Math.min(box.y0, y);
      box.y1 = Math.max(box.y1, y + 1);
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        const next = ny * columns + nx;
        if (nx >= 0 && nx < columns && ny >= 0 && ny < rows && ink[next]) {
          ink[next] = 0;
          pending.push(next);
        }
      }
    }
    shapes.push(box);
  }
  return shapes;
}
