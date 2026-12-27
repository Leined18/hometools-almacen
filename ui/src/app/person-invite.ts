import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Observable } from 'rxjs';
import { PeopleApi, Person } from './access.api';
import { fold } from './pictogram';
import { toUiProblem } from './problem';
import { Member, SentInvitation, SpacesApi } from './spaces.api';

/** Invitar eligiendo a alguien de VitaTools. Entra cuando acepta, no antes. */
@Component({
  selector: 'ht-person-invite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sent().length > 0) {
      <h4>Esperando respuesta</h4>
      <ul class="rows">
        @for (invitation of sent(); track invitation.id) {
          <li>
            <span class="row-main">{{ invitation.name }}</span>
            <button
              type="button"
              class="button button-ghost button-sm"
              [attr.aria-label]="'Anular la invitación a ' + invitation.name"
              [disabled]="busy()"
              (click)="cancel(invitation)"
            >
              Anular
            </button>
          </li>
        }
      </ul>
    }
    @if (people(); as all) {
      <h4 id="people-title">Elige a quién invitar</h4>
      @if (all.length > 6) {
        <input
          class="find"
          type="search"
          autocomplete="off"
          placeholder="Buscar por nombre"
          aria-label="Buscar a una persona por su nombre"
          #find
          (input)="search.set(find.value)"
        />
      }
      <ul class="rows people" aria-labelledby="people-title">
        @for (person of shown(); track person.key) {
          <li>
            <span class="row-main">{{ person.name }}</span>
            <button
              type="button"
              class="button button-primary button-sm"
              [attr.aria-label]="'Invitar a ' + person.name"
              [disabled]="busy()"
              (click)="invite(person)"
            >
              Invitar
            </button>
          </li>
        } @empty {
          <li>
            {{ search() ? 'Nadie se llama así.' : 'No queda nadie por invitar. Usa un código.' }}
          </li>
        }
      </ul>
    } @else if (!error()) {
      <button type="button" class="button button-primary" [disabled]="busy()" (click)="open()">
        {{ busy() ? 'Buscando…' : 'Elegir a una persona de VitaTools' }}
      </button>
    }
    @if (error(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
      <button type="button" class="button button-ghost button-sm" (click)="open()">
        Reintentar
      </button>
    }
    <p class="ht-visually-hidden" role="status">{{ announcement() }}</p>
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 12px;
    }
    h4 {
      margin: 14px 0 6px;
      font-size: 0.95rem;
    }
    .find {
      width: 100%;
      min-height: 44px;
      margin-bottom: 8px;
      padding: 0 14px;
      border: 1px solid var(--ht-color-border);
      border-radius: 14px;
      background: var(--ht-color-surface-muted);
    }
    .people {
      max-height: 280px;
      overflow-y: auto;
    }
  `,
})
export class PersonInvite {
  readonly spaceId = input.required<string>();
  /** Quién está ya dentro: no se le ofrece. */
  readonly members = input.required<Member[]>();

  private readonly api = inject(SpacesApi);
  private readonly peopleApi = inject(PeopleApi);
  protected readonly people = signal<Person[] | null>(null);
  protected readonly sent = signal<SentInvitation[]>([]);
  protected readonly search = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly announcement = signal('');

  protected readonly shown = computed(() => {
    const taken = new Set([...this.members(), ...this.sent()].map(({ person }) => person));
    const words = fold(this.search()).trim();
    return (this.people() ?? []).filter(
      ({ key, name }) => !taken.has(key) && fold(name).includes(words),
    );
  });

  constructor() {
    effect(() => {
      const spaceId = this.spaceId();
      untracked(() => this.run(this.api.sentInvitations(spaceId), (sent) => this.sent.set(sent)));
    });
  }

  protected open(): void {
    this.run(
      this.peopleApi.others(),
      (people) => this.people.set(people),
      'No se pudo abrir la lista de personas. También puedes invitar con un código.',
    );
  }

  protected invite(person: Person): void {
    this.run(this.api.invitePerson(this.spaceId(), person.key, person.name), (invitation) => {
      this.sent.update((sent) => [...sent, invitation]);
      this.announcement.set(`${person.name}: invitación enviada`);
    });
  }

  protected cancel(invitation: SentInvitation): void {
    this.run(this.api.cancelInvitation(this.spaceId(), invitation.id), () => {
      this.sent.update((sent) => sent.filter(({ id }) => id !== invitation.id));
      this.announcement.set(`${invitation.name}: invitación anulada`);
    });
  }

  private run<T>(request$: Observable<T>, onSuccess: (value: T) => void, message?: string): void {
    this.busy.set(true);
    this.error.set(null);
    request$.subscribe({
      next: (value) => {
        this.busy.set(false);
        onSuccess(value);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(message ?? toUiProblem(err).message);
      },
    });
  }
}
