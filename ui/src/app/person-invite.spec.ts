import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PeopleApi } from './access.api';
import { PersonInvite } from './person-invite';
import { SpacesApi } from './spaces.api';

describe('PersonInvite', () => {
  const spaces = { sentInvitations: vi.fn(), invitePerson: vi.fn(), cancelInvitation: vi.fn() };
  const people = { others: vi.fn() };
  let fixture: ComponentFixture<PersonInvite>;
  const text = () => fixture.nativeElement.textContent as string;

  async function click(name: string): Promise<void> {
    const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    buttons
      .find((b) => (b.getAttribute('aria-label') ?? b.textContent!).trim().startsWith(name))!
      .click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    spaces.sentInvitations.mockReturnValue(of([]));
    people.others.mockReturnValue(
      of([
        { key: 'a', name: 'Ana' },
        { key: 'l', name: 'Luis' },
      ]),
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: SpacesApi, useValue: spaces },
        { provide: PeopleApi, useValue: people },
      ],
    });
    fixture = TestBed.createComponent(PersonInvite);
    fixture.componentRef.setInput('spaceId', 's');
    fixture.componentRef.setInput('members', [{ person: 'a' }]);
    await fixture.whenStable();
  });

  it('offers whoever is not in yet and shows who has to answer', async () => {
    await click('Elegir');
    expect(text()).not.toContain('Ana');

    spaces.invitePerson.mockReturnValue(of({ id: 'i', person: 'l', name: 'Luis', expiresAt: '' }));
    await click('Invitar a Luis');
    expect(spaces.invitePerson).toHaveBeenCalledWith('s', 'l', 'Luis');
    expect(text()).toContain('Esperando respuesta');
    expect(text()).toContain('No queda nadie por invitar');

    spaces.cancelInvitation.mockReturnValue(of(undefined));
    await click('Anular');
    expect(text()).not.toContain('Esperando respuesta');
    expect(text()).toContain('Luis');
  });

  it('points to the code when the list cannot be opened', async () => {
    people.others.mockReturnValue(throwError(() => new Error()));
    await click('Elegir');
    expect(text()).toContain('invitar con un código');
  });
});
