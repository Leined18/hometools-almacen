import { Injectable } from '@angular/core';
import { ReadCode } from './barcode';

/** De sobra para leer un QR pequeño sin llenar la memoria del móvil. */
const MAX_SIDE = 3000;

/** Lee códigos de barras y QR en el propio dispositivo (ZXing). Es un servicio para poder cambiarlo en las pruebas. */
@Injectable({ providedIn: 'root' })
export class BarcodeReader {
  read = readCodes;
}

/** Todos los códigos de la foto. */
async function readCodes(file: Blob): Promise<ReadCode[]> {
  const [{ prepareZXingModule, readBarcodes }, pixels] = await Promise.all([
    import('zxing-wasm/reader'),
    pixelsOf(file),
  ]);
  prepareZXingModule({
    // De esta misma app: por defecto la librería lo descarga de un servidor ajeno.
    overrides: { locateFile: (name: string) => new URL(`ocr/${name}`, document.baseURI).href },
  });
  const codes = await readBarcodes(pixels);
  return codes.map(({ format, text }) => ({ format, text }));
}

async function pixelsOf(file: Blob): Promise<ImageData> {
  const photo = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(photo.width, photo.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(photo.width * scale);
    canvas.height = Math.round(photo.height * scale);
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(photo, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  } finally {
    photo.close();
  }
}
