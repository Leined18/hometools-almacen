import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { productsIn } from './barcode';
import { BarcodeReader } from './barcode-reader';

/** Entre lectura y lectura: rápido para la persona y tranquilo para la batería. */
const PAUSE_MS = 150;
/** Un código que sigue delante no se cuenta otra vez hasta que lleva este tiempo fuera. */
const GONE_MS = 1500;

/** Lo que queda fuera del recuadro por cada lado, en tanto por uno. El mismo que en los estilos. */
const GUIDE = { x: 0.12, y: 0.28 };
/** Sin dejar nada fuera: un producto no cabe en el recuadro. */
export const WHOLE = { x: 0, y: 0 };

/** La cámara en directo: avisa de cada producto que pasa por delante. Se enciende al crearse y se apaga al quitarse. */
@Component({
  selector: 'ht-barcode-camera',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.receipt]': 'receipt()' },
  template: `
    <video #video muted playsinline aria-label="Lo que ve la cámara"></video>
    @if (!receipt()) {
      <span class="guide" aria-hidden="true"></span>
    }
    @if (!ready()) {
      <p class="waiting" role="status">Encendiendo la cámara…</p>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      overflow: hidden;
      border-radius: 16px;
      background: #000;
    }
    video {
      display: block;
      width: 100%;
      height: min(42vh, 420px);
      object-fit: cover;
    }
    /* Un tique es alto: se le deja casi toda la pantalla. */
    :host(.receipt) video {
      height: min(60vh, 720px);
    }
    .guide {
      position: absolute;
      inset: 28% 12%;
      border: 3px solid #fff;
      border-radius: 14px;
      box-shadow: 0 0 0 100vmax rgb(0 0 0 / 35%);
    }
    .waiting {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      margin: 0;
      color: #fff;
    }
  `,
})
export class BarcodeCamera {
  /** Para hacerle una foto a un tique: con más detalle y sin buscar códigos. */
  readonly receipt = input(false);
  /** El código de un producto. */
  readonly found = output<string>();
  /** No se puede usar; el texto dice por qué. */
  readonly failed = output<string>();

  private readonly codes = inject(BarcodeReader);
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  protected readonly ready = signal(false);
  private stream: MediaStream | null = null;
  private stopped = false;
  /** Cuándo se vio por última vez cada código. */
  private readonly seen = new Map<string, number>();
  /** Los de la lectura anterior: hasta verlo dos veces seguidas puede estar mal leído. */
  private previous: string[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
    afterNextRender(() => void this.start());
  }

  private async start(): Promise<void> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: this.receipt() ? 2560 : 1280 },
          height: { ideal: this.receipt() ? 1440 : 720 },
        },
      });
      this.stream = stream;
      // Se cerró mientras se pedía permiso.
      if (this.stopped) return this.stop();
      const video = this.video().nativeElement;
      video.srcObject = stream;
      await video.play();
      this.ready.set(true);
      while (!this.stopped && !this.receipt()) {
        this.report(productsIn(await this.codes.readFrame(video)));
        await new Promise((next) => setTimeout(next, PAUSE_MS));
      }
    } catch (error) {
      if (this.stopped) return;
      console.error('No se pudo usar la cámara', error);
      this.stop();
      this.failed.emit(reasonOf(error));
    }
  }

  /** Lo que se ve ahora, dentro del recuadro o entero; `null` si la cámara aún no está lista. */
  capture(margin = GUIDE): HTMLCanvasElement | null {
    const video = this.video().nativeElement;
    if (!this.ready() || !video.videoWidth || !video.clientWidth) return null;
    // El vídeo llena su hueco y lo que sobra se recorta por los lados.
    const scale = Math.max(
      video.clientWidth / video.videoWidth,
      video.clientHeight / video.videoHeight,
    );
    const width = (video.clientWidth / scale) * (1 - 2 * margin.x);
    const height = (video.clientHeight / scale) * (1 - 2 * margin.y);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width);
    canvas.height = Math.round(height);
    canvas
      .getContext('2d')!
      .drawImage(
        video,
        (video.videoWidth - width) / 2,
        (video.videoHeight - height) / 2,
        width,
        height,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    return canvas;
  }

  private report(products: string[]): void {
    if (this.stopped) return;
    const now = Date.now();
    for (const product of products) {
      const last = this.seen.get(product);
      if (last !== undefined && now - last < GONE_MS) {
        this.seen.set(product, now);
      } else if (this.previous.includes(product)) {
        this.seen.set(product, now);
        navigator.vibrate?.(80);
        this.found.emit(product);
      }
    }
    this.previous = products;
  }

  private stop(): void {
    this.stopped = true;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}

function reasonOf(error: unknown): string {
  switch ((error as { name?: string } | null)?.name) {
    case 'NotAllowedError':
      return 'La cámara está bloqueada. Dale permiso en el candado de la barra de direcciones, o elige una foto.';
    case 'NotFoundError':
      return 'No se ha encontrado ninguna cámara. Puedes elegir una foto.';
    case 'NotReadableError':
      return 'Otra aplicación está usando la cámara. Ciérrala, o elige una foto.';
    default:
      return 'Aquí no se puede usar la cámara en directo. Puedes elegir una foto.';
  }
}
