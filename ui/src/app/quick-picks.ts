import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { startWith, switchMap } from 'rxjs';
import { Icon } from './icon';
import { fold, pictogramFor, sameText } from './pictogram';

/** Los que se ven sin desplegar. */
const FEW = 8;

/** Botones con lo ya usado, para rellenar un campo de texto con un toque. Se puede seguir escribiendo otro. */
@Component({
  selector: 'ht-quick-picks',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (matching().length > 0) {
      <div class="picks" role="group" [attr.aria-label]="label()">
        @for (value of shown(); track value) {
          <button
            type="button"
            class="pick"
            [attr.aria-pressed]="isChosen(value)"
            (click)="pick(value)"
          >
            <ht-icon [name]="pictogram(value)" /> {{ value }}
          </button>
        }
        @if (shown().length < matching().length) {
          <button type="button" class="pick more" (click)="all.set(true)">
            Ver {{ matching().length - shown().length }} más
          </button>
        }
      </div>
    }
  `,
  styles: `
    .picks {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }
    .pick {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 40px;
      max-width: 100%;
      padding: 4px 12px;
      border: 1px solid var(--ht-color-border);
      border-radius: 999px;
      color: var(--ht-color-text);
      background: var(--ht-color-surface);
      font-size: 0.9rem;
      text-align: left;
      overflow-wrap: anywhere;
      cursor: pointer;
    }
    .pick:hover {
      border-color: var(--ht-color-primary);
    }
    .pick[aria-pressed='true'] {
      color: var(--ht-color-text-on-primary);
      border-color: transparent;
      background: var(--ht-color-primary);
    }
    .more {
      border-style: dashed;
      color: var(--ht-color-text-muted);
    }
  `,
})
export class QuickPicks {
  readonly control = input.required<FormControl<string>>();
  readonly values = input.required<string[]>();
  /** Qué se elige, para quien usa un lector de pantalla. */
  readonly label = input.required<string>();
  readonly picked = output<string>();

  protected readonly pictogram = pictogramFor;
  protected readonly all = signal(false);
  private readonly text = toSignal(
    toObservable(this.control).pipe(
      switchMap((control) => control.valueChanges.pipe(startWith(control.value))),
    ),
    { initialValue: '' },
  );

  /** Al escribir algo nuevo quedan los que se parecen; con uno elegido se ven todos, para poder cambiarlo. */
  protected readonly matching = computed(() => {
    const typed = this.text();
    const values = this.values();
    if (!typed.trim() || values.some((value) => sameText(value, typed))) {
      return values;
    }
    return values.filter((value) => fold(value).includes(fold(typed).trim()));
  });

  /** El elegido se ve siempre, aunque esté entre los que quedan por desplegar. */
  protected readonly shown = computed(() => {
    const values = this.matching();
    return this.all() || values.length <= FEW + 1
      ? values
      : values.filter((value, index) => index < FEW || this.isChosen(value));
  });

  protected isChosen(value: string): boolean {
    return sameText(value, this.text());
  }

  /** Volver a tocar el elegido lo quita. */
  protected pick(value: string): void {
    this.control().setValue(this.isChosen(value) ? '' : value);
    this.control().markAsDirty();
    this.picked.emit(value);
  }
}
