import { Injectable } from '@angular/core';
import { Box, digitsIn } from './price-label';
import { textReader } from './receipt-reader';

/** Altos a los que se igualan las cifras. Ninguno acierta siempre: si con uno faltan o sobran, se prueba el siguiente. */
const SIZES = [40, 56, 32];

/** Lee el precio de una etiqueta en el propio dispositivo. Es un servicio para poder cambiarlo en las pruebas. */
@Injectable({ providedIn: 'root' })
export class PriceReader {
  read = readPrice;
}

/**
 * El precio que se ve en la imagen, en euros; `null` si no se encuentra. Las cifras se leen solas y todas del mismo alto:
 * con los céntimos más pequeños, el lector los confunde.
 */
async function readPrice(image: HTMLCanvasElement): Promise<number | null> {
  const digits = digitsIn(image.getContext('2d')!.getImageData(0, 0, image.width, image.height));
  if (!digits) return null;

  const all = [...digits.euros, ...digits.cents];
  const reader = await textReader('digits');
  for (const size of SIZES) {
    const { data } = await reader.recognize(inARow(image, all, size));
    const text = data.text.replace(/\D/g, '');
    if (text.length === all.length) return Number(text) / 100;
  }
  return null;
}

/** Esas cifras en fila, del mismo alto y en negro sobre blanco. */
function inARow(image: HTMLCanvasElement, digits: Box[], size: number): HTMLCanvasElement {
  const gap = Math.round(size / 4);
  const widths = digits.map((box) => ((box.x1 - box.x0) * size) / (box.y1 - box.y0));
  const row = document.createElement('canvas');
  row.width = Math.ceil(widths.reduce((sum, width) => sum + width + gap, 3 * gap));
  row.height = size + 4 * gap;
  const context = row.getContext('2d')!;
  // El fondo de la propia etiqueta: un punto junto a la primera cifra.
  context.drawImage(image, digits[0].x0 - 1, digits[0].y0 - 1, 1, 1, 0, 0, row.width, row.height);
  context.imageSmoothingQuality = 'high';
  let left = 2 * gap;
  digits.forEach((box, i) => {
    const [width, height] = [box.x1 - box.x0, box.y1 - box.y0];
    context.drawImage(image, box.x0, box.y0, width, height, left, 2 * gap, widths[i], size);
    left += widths[i] + gap;
  });

  const pixels = context.getImageData(0, 0, row.width, row.height);
  const { data } = pixels;
  const levels = new Float32Array(data.length / 4).map(
    (_, i) => data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2],
  );
  const paper = levels[0];
  const contrast = levels.reduce((most, level) => Math.max(most, Math.abs(level - paper)), 1);
  levels.forEach((level, i) => {
    data.fill(255 - (255 * Math.abs(level - paper)) / contrast, i * 4, i * 4 + 3);
  });
  context.putImageData(pixels, 0, 0);
  return row;
}
