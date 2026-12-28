import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { placesToPick } from './categories';
import { contextOf } from './context';
import { QuickPicks } from './quick-picks';
import { SpaceKind } from './spaces.api';

/** Categoría y lugar de algo que se está apuntando, con un toque o escribiendo. */
@Component({
  selector: 'ht-line-place',
  imports: [ReactiveFormsModule, QuickPicks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="form-grid" [formGroup]="form">
      <div>
        <label class="field">
          <span>Categoría</span>
          <input
            formControlName="category"
            maxlength="80"
            autocomplete="off"
            [placeholder]="'Ej.: ' + context().categories[0]"
          />
        </label>
        <ht-quick-picks
          label="Categorías"
          [control]="form.controls.category"
          [values]="categories()"
        />
      </div>
      <div>
        <label class="field">
          <span>Dónde se guarda</span>
          <input
            formControlName="location"
            maxlength="120"
            autocomplete="off"
            [placeholder]="'Ej.: ' + context().places[0]"
          />
        </label>
        <ht-quick-picks label="Lugares" [control]="form.controls.location" [values]="places()" />
      </div>
    </div>
  `,
  styles: `
    .field {
      margin-bottom: 8px;
    }
  `,
})
export class LinePlace implements OnInit {
  readonly kind = input.required<SpaceKind>();
  readonly category = input.required<string>();
  readonly location = input.required<string>();
  /** Lo que ya se usa en el espacio. */
  readonly categories = input.required<string[]>();
  readonly locations = input.required<string[]>();
  readonly changed = output<{ category: string; location: string }>();

  protected readonly context = computed(() => contextOf(this.kind()));
  protected readonly places = computed(() => placesToPick(this.locations(), this.kind()));
  protected readonly form = inject(NonNullableFormBuilder).group({ category: '', location: '' });

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.changed.emit(this.form.getRawValue()));
  }

  ngOnInit(): void {
    this.form.setValue(
      { category: this.category(), location: this.location() },
      { emitEvent: false },
    );
  }
}
