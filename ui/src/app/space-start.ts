import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { contextOf } from './context';
import { toUiProblem, UiProblem } from './problem';
import { SessionService } from './session.service';
import { SpaceKind, SpacesApi } from './spaces.api';
import { SpacesStore } from './spaces.store';

/** Crear un espacio o entrar en uno con un código: el primer paso, y también para añadir otro. */
@Component({
  selector: 'ht-space-start',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tabs" role="group" aria-label="Cómo quieres empezar">
      <button
        type="button"
        class="tab"
        [attr.aria-pressed]="mode() === 'create'"
        (click)="show('create')"
      >
        Crear un espacio
      </button>
      <button
        type="button"
        class="tab"
        [attr.aria-pressed]="mode() === 'join'"
        (click)="show('join')"
      >
        Tengo un código
      </button>
    </div>

    <form [formGroup]="form" (ngSubmit)="submit()" class="stack" novalidate>
      @if (problem(); as p) {
        <p class="alert alert-error" role="alert">{{ p.fieldErrors['code'] ?? p.message }}</p>
      }
      @if (mode() === 'create') {
        <label class="field">
          <span>Nombre del espacio</span>
          <input formControlName="name" maxlength="80" [placeholder]="'Ej.: ' + example()" />
        </label>
        <fieldset class="choices">
          <legend>¿Para quién es?</legend>
          <label><input type="radio" formControlName="kind" value="HOME" /> Casa</label>
          <label><input type="radio" formControlName="kind" value="BUSINESS" /> Empresa</label>
        </fieldset>
      } @else {
        <label class="field">
          <span>Código de invitación</span>
          <input
            formControlName="code"
            maxlength="40"
            placeholder="ABCDE-FGHJK"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
          />
          <small class="field-hint">Te lo da quien gestiona el espacio. Sirve una vez.</small>
        </label>
      }
      <label class="field">
        <span>Tu nombre</span>
        <input formControlName="memberName" maxlength="80" autocomplete="given-name" />
        <small class="field-hint">Lo verán las demás personas del espacio.</small>
      </label>
      <button type="submit" class="button button-primary" [disabled]="busy()">
        {{ mode() === 'create' ? 'Crear espacio' : 'Entrar' }}
      </button>
    </form>
  `,
})
export class SpaceStart {
  readonly done = output<void>();

  private readonly api = inject(SpacesApi);
  private readonly store = inject(SpacesStore);
  protected readonly mode = signal<'create' | 'join'>('create');
  protected readonly busy = signal(false);
  protected readonly problem = signal<UiProblem | null>(null);

  readonly form = inject(NonNullableFormBuilder).group({
    name: [''],
    kind: ['HOME' as SpaceKind],
    code: [''],
    memberName: [displayName(inject(SessionService).user()?.name)],
  });

  /** Para quién es, mientras se elige. */
  readonly kind = toSignal(this.form.controls.kind.valueChanges, {
    initialValue: 'HOME' as SpaceKind,
  });
  protected readonly example = computed(() => contextOf(this.kind()).spaceExample);

  show(mode: 'create' | 'join'): void {
    this.mode.set(mode);
    this.problem.set(null);
  }

  submit(): void {
    const { name, kind, code, memberName } = this.form.getRawValue();
    const missing = this.mode() === 'create' ? !name.trim() : !code.trim();
    if (missing || !memberName.trim()) {
      this.problem.set({ status: 400, message: 'Rellena todos los campos.', fieldErrors: {} });
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    const request$ =
      this.mode() === 'create'
        ? this.api.create(name, kind, memberName)
        : this.api.join(code, memberName);
    request$.subscribe({
      next: (space) => {
        this.busy.set(false);
        this.form.patchValue({ name: '', code: '' });
        this.store.put(space);
        this.done.emit();
      },
      error: (err) => {
        this.busy.set(false);
        this.problem.set(toUiProblem(err));
      },
    });
  }
}

/** Auth0 usa el correo como nombre si no hay otro: no se propone, para no enseñarlo sin querer. */
export function displayName(name: string | null | undefined): string {
  return name && !name.includes('@') ? name : '';
}
