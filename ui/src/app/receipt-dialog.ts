import {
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
import { Observable, Subscription } from 'rxjs';
import { Dialog } from './dialog';
import { toUiProblem } from './problem';
import { MAX_RECEIPT_BYTES, RECEIPT_TYPES, ReceiptLinks, ReceiptsApi } from './receipts.api';

/** Otra compra que puede estar en el mismo tique. */
export interface ReceiptCandidate {
  id: string;
  name: string;
}

/** Poner, ver y quitar el tique de una compra o de un gasto. */
@Component({
  selector: 'ht-receipt-dialog',
  imports: [Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ht-dialog #dialog [heading]="heading()" (closed)="clear()">
      @if (receiptId(); as id) {
        @if (url(); as source) {
          @if (isImage()) {
            <img [src]="source" [alt]="'Tique de ' + name()" />
          } @else {
            <p>El tique es un PDF.</p>
            <a class="button button-ghost" [href]="source" download="tique.pdf">Descargar el PDF</a>
          }
        } @else if (!problem()) {
          <div class="placeholder" role="status">
            <span class="spinner" aria-hidden="true"></span>
            Abriendo el tique…
          </div>
        }
        @if (problem(); as message) {
          <p class="alert alert-error" role="alert">{{ message }}</p>
        }
        @if (confirming()) {
          <p>
            El archivo se borra para todos. Si el tique es de varias compras, se quita de todas. El
            gasto no cambia.
          </p>
        }
        <footer class="dialog-actions">
          @if (confirming()) {
            <button type="button" class="button button-ghost" (click)="confirming.set(false)">
              No
            </button>
            <button
              type="button"
              class="button button-danger"
              [disabled]="busy()"
              (click)="remove(id)"
            >
              Sí, quitar
            </button>
          } @else {
            <button type="button" class="button button-danger-ghost" (click)="confirming.set(true)">
              Quitar tique
            </button>
          }
        </footer>
      } @else {
        <form (submit)="save($event)">
          <label class="field">
            <span>Foto o PDF</span>
            <input
              #file
              type="file"
              [accept]="types"
              [attr.aria-invalid]="!!problem()"
              aria-describedby="receipt-hint receipt-error"
              (change)="problem.set(null)"
            />
          </label>
          <small id="receipt-hint" class="field-hint">
            Solo lo verán las personas de este espacio. El importe no se lee solo.
          </small>
          @if (candidates().length > 0) {
            <fieldset>
              <legend>¿Hay más compras en este tique?</legend>
              @for (candidate of candidates(); track candidate.id) {
                <label class="check">
                  <input
                    type="checkbox"
                    [checked]="chosen().has(candidate.id)"
                    (change)="toggle(candidate.id)"
                  />
                  {{ candidate.name }}
                </label>
              }
            </fieldset>
          }
          <p id="receipt-error" class="field-error" role="alert">{{ problem() }}</p>
          <footer class="dialog-actions">
            <button type="button" class="button button-ghost" (click)="dialog.close()">
              Cancelar
            </button>
            <button type="submit" class="button button-primary" [disabled]="busy()">
              {{ busy() ? 'Guardando…' : 'Guardar' }}
            </button>
          </footer>
        </form>
      }
    </ht-dialog>
  `,
  styles: `
    img {
      display: block;
      max-width: 100%;
      margin: 0 auto;
      border-radius: var(--ht-radius-md);
    }
    a.button {
      display: inline-flex;
      align-items: center;
      text-decoration: none;
    }
    fieldset {
      margin: 16px 0 0;
      padding: 0;
      border: 0;
    }
    legend {
      padding: 0;
      font-weight: 600;
      font-size: 0.92rem;
    }
    .check {
      min-height: 44px;
    }
  `,
})
export class ReceiptDialog {
  readonly spaceId = input.required<string>();
  /** Se ha puesto o quitado un tique: hay que volver a leer la lista. */
  readonly changed = output<string>();

  private readonly api = inject(ReceiptsApi);
  private readonly dialog = viewChild.required(Dialog);
  private readonly file = viewChild<ElementRef<HTMLInputElement>>('file');
  private links: ReceiptLinks = {};
  private loading?: Subscription;

  protected readonly types = RECEIPT_TYPES;
  protected readonly heading = signal('');
  protected readonly name = signal('');
  protected readonly receiptId = signal<string | null>(null);
  protected readonly url = signal<string | null>(null);
  protected readonly isImage = signal(false);
  protected readonly candidates = signal<ReceiptCandidate[]>([]);
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  /** @param candidates compras sin tique que pueden ir en el mismo */
  attach(name: string, links: ReceiptLinks, candidates: ReceiptCandidate[] = []): void {
    this.clear();
    this.links = links;
    this.name.set(name);
    this.heading.set(`Tique de ${name}`);
    this.candidates.set(candidates);
    this.receiptId.set(null);
    const file = this.file();
    if (file) {
      file.nativeElement.value = '';
    }
    this.dialog().open();
  }

  view(name: string, receiptId: string): void {
    this.clear();
    this.name.set(name);
    this.heading.set(`Tique de ${name}`);
    this.receiptId.set(receiptId);
    this.dialog().open();
    this.loading = this.api.get(receiptId).subscribe({
      next: (content) => {
        this.isImage.set(content.type.startsWith('image/'));
        this.url.set(URL.createObjectURL(content));
      },
      error: (err) => this.problem.set(toUiProblem(err).message),
    });
  }

  protected toggle(id: string): void {
    this.chosen.update((chosen) => {
      const next = new Set(chosen);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected save(event: Event): void {
    event.preventDefault();
    const file = this.file()?.nativeElement.files?.[0];
    if (!file) {
      this.problem.set('Elige una foto o un PDF.');
      return;
    }
    if (file.type === 'application/pdf' && file.size > MAX_RECEIPT_BYTES) {
      this.problem.set('El PDF no puede pasar de 5 MB.');
      return;
    }
    const purchaseIds = [...(this.links.purchaseIds ?? []), ...this.chosen()];
    this.run(this.api.add(this.spaceId(), file, { ...this.links, purchaseIds }), 'Tique guardado');
  }

  protected remove(id: string): void {
    this.run(this.api.remove(id), 'Tique quitado');
  }

  /** Suelta el archivo de la memoria y deja la ventana como nueva. */
  protected clear(): void {
    this.loading?.unsubscribe();
    const url = this.url();
    if (url) {
      URL.revokeObjectURL(url);
    }
    this.url.set(null);
    this.problem.set(null);
    this.confirming.set(false);
    this.chosen.set(new Set());
  }

  private run(request$: Observable<unknown>, message: string): void {
    this.busy.set(true);
    this.problem.set(null);
    request$.subscribe({
      next: () => {
        this.busy.set(false);
        this.dialog().close();
        this.changed.emit(message);
      },
      error: (err) => {
        this.busy.set(false);
        const problem = toUiProblem(err);
        this.problem.set(problem.fieldErrors['file'] ?? problem.message);
      },
    });
  }
}
