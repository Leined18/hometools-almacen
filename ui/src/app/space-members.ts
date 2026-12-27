import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Observable } from 'rxjs';
import { PersonInvite } from './person-invite';
import { toUiProblem } from './problem';
import { Invitation, Member, MemberRole, Space, SpacesApi } from './spaces.api';
import { SpacesStore } from './spaces.store';

/** Quién está en el espacio. Los propietarios invitan, nombran propietarios y sacan a gente. */
@Component({
  selector: 'ht-space-members',
  imports: [DatePipe, PersonInvite],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>Personas</h3>
    @if (error(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
    }
    <ul class="rows">
      @for (member of members(); track member.id) {
        <li>
          <span class="row-main">
            {{ member.name }}
            @if (member.me) {
              <small>(tú)</small>
            }
          </span>
          @if (owner() && !member.me) {
            <select
              class="select-sm"
              [attr.aria-label]="'Rol de ' + member.name"
              (change)="changeRole(member, $any($event.target))"
            >
              <option value="MEMBER" [selected]="member.role === 'MEMBER'">Miembro</option>
              <option value="OWNER" [selected]="member.role === 'OWNER'">Propietario</option>
            </select>
            @if (removing() === member.id) {
              <button type="button" class="button button-danger button-sm" (click)="remove(member)">
                Sí, sacar
              </button>
            } @else {
              <button
                type="button"
                class="button button-danger-ghost button-sm"
                [attr.aria-label]="'Sacar a ' + member.name"
                (click)="removing.set(member.id)"
              >
                Sacar
              </button>
            }
          } @else {
            <span class="chip">{{ member.role === 'OWNER' ? 'Propietario' : 'Miembro' }}</span>
          }
        </li>
      }
    </ul>

    @if (owner()) {
      <h3 class="invite-title">Invitar a alguien</h3>
      <ht-person-invite [spaceId]="space().id" [members]="members()" />
      @if (invitation(); as i) {
        <div class="invitation" role="status">
          <p>
            Pásale este código. Sirve para una persona, hasta el {{ i.expiresAt | date: 'd/M' }}.
          </p>
          <p class="code">{{ i.code }}</p>
          <button type="button" class="button button-ghost button-sm" (click)="copy(i.code)">
            {{ copied() ? 'Copiado ✓' : 'Copiar' }}
          </button>
        </div>
      } @else {
        <button type="button" class="button button-ghost" (click)="invite()">
          Invitar con un código
        </button>
      }
      <p class="field-hint">
        En la lista salen quienes ya tienen acceso a HomeTools. Verán la invitación al abrir
        Almacén. Con un código, la persona también necesita ese acceso: puede pedirlo al entrar.
      </p>
    }
  `,
  styles: `
    .invite-title {
      margin: 20px 0 10px;
    }
  `,
})
export class SpaceMembers {
  readonly space = input.required<Space>();
  readonly left = output<void>();

  private readonly api = inject(SpacesApi);
  private readonly store = inject(SpacesStore);
  protected readonly members = signal<Member[]>([]);
  protected readonly invitation = signal<Invitation | null>(null);
  protected readonly copied = signal(false);
  protected readonly removing = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => this.load(this.space().id));
  }

  protected owner(): boolean {
    return this.space().role === 'OWNER';
  }

  protected invite(): void {
    this.copied.set(false);
    this.run(this.api.invite(this.space().id), (invitation) => this.invitation.set(invitation));
  }

  protected copy(code: string): void {
    navigator.clipboard?.writeText(code).then(
      () => this.copied.set(true),
      () => this.error.set('No se pudo copiar. Selecciona el código y cópialo a mano.'),
    );
  }

  protected changeRole(member: Member, select: HTMLSelectElement): void {
    const role = select.value as MemberRole;
    this.run(this.api.changeRole(this.space().id, member.id, role), () => this.reload());
  }

  protected remove(member: Member): void {
    this.run(this.api.removeMember(this.space().id, member.id), () => this.reload());
  }

  /** Salir yo del espacio. */
  leave(): void {
    const me = this.members().find((m) => m.me);
    if (me) {
      const id = this.space().id;
      this.run(this.api.removeMember(id, me.id), () => {
        this.store.remove(id);
        this.left.emit();
      });
    }
  }

  private reload(): void {
    this.load(this.space().id);
  }

  private load(spaceId: string): void {
    this.invitation.set(null);
    this.removing.set(null);
    this.run(this.api.members(spaceId), (members) => this.members.set(members));
  }

  private run<T>(request$: Observable<T>, onSuccess: (value: T) => void): void {
    this.error.set(null);
    request$.subscribe({
      next: onSuccess,
      error: (err) => this.error.set(toUiProblem(err).message),
    });
  }
}
