import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { toUiProblem } from './problem';
import { SessionService } from './session.service';
import { displayName } from './space-start';
import { ReceivedInvitation, Space, SpacesApi } from './spaces.api';

/** Los espacios a los que me invitan: entro si acepto. */
@Component({
  selector: 'ht-received-invitations',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (invitation of invitations(); track invitation.id) {
      <form class="invite" (submit)="accept($event, invitation, name)">
        <p>
          <strong>{{ invitation.invitedBy }}</strong> te invita a compartir
          <strong>{{ invitation.space }}</strong>.
        </p>
        <label class="field">
          <span>Tu nombre, para que te vean</span>
          <input #name maxlength="80" autocomplete="given-name" [value]="myName" />
        </label>
        <div class="actions">
          <button type="submit" class="button button-primary" [disabled]="busy()">Aceptar</button>
          <button
            type="button"
            class="button button-ghost"
            [disabled]="busy()"
            (click)="decline(invitation)"
          >
            Rechazar
          </button>
        </div>
      </form>
    }
    @if (error(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
    }
  `,
  styles: `
    .invite {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: 12px 20px;
      margin-bottom: 16px;
      padding: 18px 20px;
      border: 1px solid var(--ht-color-primary);
      border-radius: 20px;
      background: var(--ht-color-primary-soft);
    }
    p {
      flex: 1 1 240px;
      margin: 0;
      align-self: center;
      overflow-wrap: anywhere;
    }
    .field {
      flex: 1 1 200px;
    }
    .actions {
      display: flex;
      gap: 10px;
    }
  `,
})
export class ReceivedInvitations {
  readonly accepted = output<Space>();

  private readonly api = inject(SpacesApi);
  protected readonly myName = displayName(inject(SessionService).user()?.name);
  protected readonly invitations = signal<ReceivedInvitation[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // Si falla no se dice nada: no es lo que la persona ha venido a hacer.
    this.api
      .receivedInvitations()
      .pipe(takeUntilDestroyed())
      .subscribe({ next: (list) => this.invitations.set(list), error: () => undefined });
  }

  protected accept(event: Event, invitation: ReceivedInvitation, name: HTMLInputElement): void {
    event.preventDefault();
    if (!name.value.trim()) {
      name.focus();
      return;
    }
    this.run(invitation, this.api.acceptInvitation(invitation.id, name.value), (space) =>
      this.accepted.emit(space),
    );
  }

  protected decline(invitation: ReceivedInvitation): void {
    this.run(invitation, this.api.declineInvitation(invitation.id), () => undefined);
  }

  private run<T>(
    invitation: ReceivedInvitation,
    request$: Observable<T>,
    done: (value: T) => void,
  ): void {
    this.busy.set(true);
    this.error.set(null);
    request$.subscribe({
      next: (value) => {
        this.busy.set(false);
        this.invitations.update((list) => list.filter(({ id }) => id !== invitation.id));
        done(value);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(toUiProblem(err).message);
      },
    });
  }
}
