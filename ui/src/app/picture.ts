/** Lado mayor de la foto de un objeto: se ve nítida en grande y ocupa unos 100 KB. */
const ITEM_PIXELS = 800;
/** Lo que ocupa una foto como mucho, en base64: el servidor admite 300 KB. */
const MAX_LENGTH = 380_000;

/** Una foto del dispositivo, como dirección `data:` lista para enseñarla y guardarla. */
export async function pictureIn(file: Blob): Promise<string> {
  const image = await createImageBitmap(file);
  const picture = pictureOf(image, image.width, image.height);
  image.close();
  return picture;
}

/** La foto de un objeto a partir de lo que ya está dibujado. */
export function pictureOf(source: CanvasImageSource, width: number, height: number): string {
  const canvas = shrink(source, width, height, ITEM_PIXELS);
  const picture = canvas.toDataURL('image/jpeg', 0.8);
  // Una foto con muchísimo detalle puede pasarse: con algo menos de calidad cabe.
  return picture.length > MAX_LENGTH ? canvas.toDataURL('image/jpeg', 0.5) : picture;
}

/** Copia sin los datos ocultos de la foto, como el lugar donde se hizo, y que no pasa de ese lado mayor. */
export function shrink(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxPixels: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxPixels / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d')!;
  // JPEG no tiene transparencia: sin esto, el fondo de un PNG saldría negro.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** El contenido de una dirección `data:` en JPEG. */
export function toBlob(picture: string): Blob {
  const bytes = Uint8Array.from(atob(picture.split(',')[1]), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: 'image/jpeg' });
}
