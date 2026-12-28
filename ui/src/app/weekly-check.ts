import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { forkJoin } from 'rxjs';
import { Dialog } from './dialog';
import { ItemArt } from './item-art';
import { ItemPhoto } from './item-photo';
import { Item, ItemsApi } from './items.api';
import { toUiProblem } from './problem';
import { formatQuantity, stepSize } from './units';

/** Dos minutos a la semana: «¿quedan 3?» de unas pocas cosas que nadie toca hace tiempo. */
@Component({
  selector: 'ht-weekly-check',
  imports: [Dialog, ItemArt, ItemPhoto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ht-dialog size="narrow" heading="Repaso de la semana" (closed)="closed.emit(answered() > 0)">
      @if (item(); as it) {
        <p class="progress" role="status">
          @for (dot of questions(); track dot.id) {
            <span [class.done]="$index < answered()"></span>
          }
          <span class="ht-visually-hidden">
            Pregunta {{ answered() + 1 }} de {{ questions().length }}
          </span>
        </p>
        <div class="picture">
          <ht-item-photo [photo]="it.photo"><ht-item-art [item]="it" /></ht-item-photo>
        </div>
        <h3>{{ it.name }}</h3>
        <p class="where">{{ it.location ?? 'Sin colocar' }}</p>
        <div class="count" role="group" [attr.aria-label]="'Cuánto queda de ' + it.name">
          <button type="button" aria-label="Menos" [disabled]="!quantity()" (click)="step(-1)">
            −
          </button>
          <output>{{ quantityLabel() }}</output>
          <button type="button" aria-label="Más" (click)="step(1)">+</button>
        </div>
        @if (problem(); as message) {
          <p class="alert alert-error" role="alert">{{ message }}</p>
        }
        <button
          type="button"
          class="button button-primary button-lg"
          [disabled]="busy()"
          (click)="answer(quantity())"
        >
          {{ quantity() === it.quantity ? 'Sí, sigue igual' : 'Quedan ' + quantityLabel() }}
        </button>
        <div class="others">
          <button type="button" class="button" [disabled]="busy()" (click)="answer(0)">
            Ya no hay
          </button>
          <button type="button" class="button" [disabled]="busy()" (click)="answer(null)">
            No lo sé
          </button>
          <button type="button" class="button" [disabled]="busy()" (click)="skipAll()">
            Esta semana no
          </button>
        </div>
      } @else {
        <p class="finished" role="status">
          <strong>Listo.</strong> Tu almacén sigue siendo verdad. Hasta la semana que viene.
        </p>
        <button type="button" class="button button-primary button-lg" (click)="dialog().close()">
          Cerrar
        </button>
      }
    </ht-dialog>
  `,
  styleUrl: './weekly-check.css',
})
export class WeeklyCheck {
  readonly questions = input.required<Item[]>();
  /** Si se ha contestado algo. */
  readonly closed = output<boolean>();

  private readonly api = inject(ItemsApi);
  protected readonly dialog = viewChild.required(Dialog);
  protected readonly answered = signal(0);
  protected readonly item = computed<Item | undefined>(() => this.questions()[this.answered()]);
  protected readonly quantity = linkedSignal(() => this.item()?.quantity ?? 0);
  protected readonly quantityLabel = computed(() =>
    formatQuantity(this.quantity(), this.item()!.unit),
  );
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  open(): void {
    this.answered.set(0);
    this.problem.set(null);
    this.dialog().open();
  }

  protected step(direction: 1 | -1): void {
    const size = stepSize(this.item()!.unit);
    this.quantity.update((quantity) => Math.max(0, quantity + direction * size));
  }

  protected answer(quantity: number | null): void {
    this.send([this.item()!], quantity, () => this.answered.update((n) => n + 1));
  }

  /** Contesta «no lo sé» a lo que falta: hasta el lunes no se vuelve a avisar. */
  protected skipAll(): void {
    this.send(this.questions().slice(this.answered()), null, () => {
      this.answered.set(this.questions().length);
      this.dialog().close();
    });
  }

  private send(items: Item[], quantity: number | null, done: () => void): void {
    this.busy.set(true);
    this.problem.set(null);
    forkJoin(items.map((item) => this.api.answerCheck(item.id, quantity))).subscribe({
      next: () => {
        this.busy.set(false);
        done();
      },
      error: (err) => {
        this.busy.set(false);
        this.problem.set(toUiProblem(err).message);
      },
    });
  }
}
