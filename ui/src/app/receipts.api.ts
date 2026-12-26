import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { from, Observable, switchMap } from 'rxjs';

/** De qué es un tique: al menos una compra o un gasto. */
export interface ReceiptLinks {
  purchaseIds?: string[];
  expenseIds?: string[];
}

export const RECEIPT_TYPES = 'image/jpeg,image/png,image/webp,application/pdf';
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

/** Lado mayor de una foto: de sobra para leer un tique. */
const MAX_PIXELS = 2000;

/** Cliente de la API de tiques. */
@Injectable({ providedIn: 'root' })
export class ReceiptsApi {
  private readonly http = inject(HttpClient);
  private readonly base = 'api/v1';

  add(spaceId: string, file: File, links: ReceiptLinks): Observable<{ id: string }> {
    return from(lighten(file)).pipe(
      switchMap((content) => {
        const form = new FormData();
        form.append('file', content, 'tique');
        links.purchaseIds?.forEach((id) => form.append('purchaseIds', id));
        links.expenseIds?.forEach((id) => form.append('expenseIds', id));
        return this.http.post<{ id: string }>(`${this.base}/spaces/${spaceId}/receipts`, form);
      }),
    );
  }

  get(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/receipts/${id}`, { responseType: 'blob' });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/receipts/${id}`);
  }
}

/**
 * Reduce las fotos antes de subirlas: ocupan unas diez veces menos y pierden los datos ocultos, como el lugar donde se
 * hicieron. Un PDF, o una foto que el navegador no sepa leer, va tal cual.
 */
async function lighten(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    return file;
  }
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, MAX_PIXELS / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext('2d')!;
    // JPEG no tiene transparencia: sin esto, el fondo de un PNG saldría negro.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    return await new Promise<Blob>((resolve) =>
      canvas.toBlob((blob) => resolve(blob ?? file), 'image/jpeg', 0.8),
    );
  } catch {
    return file;
  }
}
