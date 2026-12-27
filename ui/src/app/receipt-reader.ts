import { Injectable } from '@angular/core';
import type { PSM, Worker } from 'tesseract.js';
import { matches, parseReceipt, ReadReceipt } from './receipt-parser';

/**
 * Anchos a los que se lee la foto, en orden. Ninguno es el mejor para todas: si las cuentas no salen con uno, se prueba
 * el siguiente.
 */
const WIDTHS = [1050, 1600, 750];

let worker: Promise<Worker> | null = null;

/**
 * Lector de texto (Tesseract) que funciona dentro del navegador: gratis y sin enviar la foto a nadie. Se descarga la
 * primera vez que se usa, desde esta misma app.
 */
function reader(): Promise<Worker> {
  worker ??= import('tesseract.js').then(async (module) => {
    // tesseract.js es CommonJS: en el build de Angular sus funciones llegan dentro de `default`.
    const { createWorker, OEM } =
      (module as unknown as { default?: typeof module }).default ?? module;
    const base = new URL('ocr/', document.baseURI).href;
    return createWorker('spa', OEM.LSTM_ONLY, {
      workerPath: `${base}worker.min.js`,
      corePath: `${base}core/`,
      langPath: `${base}lang`,
      workerBlobURL: false, // la CSP no admite workers desde blob:
      gzip: true,
    });
  });
  worker.catch((error: unknown) => {
    console.error('No se pudo cargar el lector de tiques', error);
    worker = null;
  });
  return worker;
}

/** Cómo está puesto el texto: un tique es un solo bloque; un precio, una línea de cifras. */
const LAYOUTS = {
  block: { mode: '6', only: '' },
  digits: { mode: '7', only: '0123456789' },
};

/** El lector, preparado para ese tipo de foto. Es el mismo para todas: tarda en cargar. */
export async function textReader(layout: keyof typeof LAYOUTS): Promise<Worker> {
  const ready = await reader();
  await ready.setParameters({
    tessedit_pageseg_mode: LAYOUTS[layout].mode as PSM,
    tessedit_char_whitelist: LAYOUTS[layout].only,
  });
  return ready;
}

/** La foto girada `turns` cuartos de vuelta y reducida a ese ancho. */
function draw(photo: ImageBitmap, turns: number, width: number): HTMLCanvasElement {
  const sideways = turns % 2 === 1;
  const scale = Math.min(1, width / (sideways ? photo.height : photo.width));
  const [w, h] = [photo.width * scale, photo.height * scale];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sideways ? h : w);
  canvas.height = Math.round(sideways ? w : h);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((turns * Math.PI) / 2);
  context.drawImage(photo, -w / 2, -h / 2, w, h);
  return canvas;
}

/** Lee tiques en el propio dispositivo. Es un servicio para poder cambiarlo en las pruebas. */
@Injectable({ providedIn: 'root' })
export class ReceiptReader {
  read = readReceipt;
}

/**
 * Lee la foto de un tique. Sin líneas si no encuentra ninguna compra.
 *
 * @param total el que dice el código del tique, si lo dice: es más de fiar que el leído
 */
async function readReceipt(file: Blob, total: number | null = null): Promise<ReadReceipt> {
  const photo = await createImageBitmap(file);
  try {
    // Sin separar en columnas: si no, los importes no quedan junto a sus nombres.
    const ocr = await textReader('block');
    const read = async (turns: number, width: number) => {
      const receipt = parseReceipt((await ocr.recognize(draw(photo, turns, width))).data.text);
      return { ...receipt, total: total ?? receipt.total };
    };

    let best = await read(0, WIDTHS[0]);
    let turns = 0;
    for (const other of [1, 3, 2]) {
      if (best.lines.length > 0) break;
      best = await read(other, WIDTHS[0]);
      turns = other;
    }
    if (best.lines.length === 0) return best;
    for (const width of WIDTHS.slice(1)) {
      if (matches(best)) break;
      const again = await read(turns, width);
      if (matches(again) || again.lines.length > best.lines.length) best = again;
    }
    return best;
  } finally {
    photo.close();
  }
}
