import { Injectable } from '@angular/core';
import type { ReaderOptions } from 'zxing-wasm/reader';
import { ReadCode } from './barcode';

/** De sobra para leer un QR pequeño sin llenar la memoria del móvil. */
const MAX_SIDE = 3000;

/** Lee códigos de barras y QR en el propio dispositivo (ZXing). Es un servicio para poder cambiarlo en las pruebas. */
@Injectable({ providedIn: 'root' })
export class BarcodeReader {
  read = readCodes;
  readFrame = readFrame;
}

/** Todos los códigos de la foto. */
async function readCodes(file: Blob): Promise<ReadCode[]> {
  const photo = await createImageBitmap(file);
  try {
    return await decode(pixelsOf(photo, photo.width, photo.height));
  } finally {
    photo.close();
  }
}

/** Los códigos de productos que ve ahora la cámara. */
function readFrame(video: HTMLVideoElement): Promise<ReadCode[]> {
  return decode(pixelsOf(video, video.videoWidth, video.videoHeight), {
    formats: ['EAN13', 'EAN8', 'UPCA'],
  });
}

async function decode(pixels: ImageData, options: ReaderOptions = {}): Promise<ReadCode[]> {
  const { prepareZXingModule, readBarcodes } = await import('zxing-wasm/reader');
  prepareZXingModule({
    // De esta misma app: por defecto la librería lo descarga de un servidor ajeno.
    overrides: { locateFile: (name: string) => new URL(`ocr/${name}`, document.baseURI).href },
  });
  const codes = await readBarcodes(pixels, options);
  return codes.map(({ format, text }) => ({ format, text }));
}

function pixelsOf(image: CanvasImageSource, width: number, height: number): ImageData {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}
