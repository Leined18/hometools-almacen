import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Item, ItemsApi } from './items.api';
import { WeeklyCheck } from './weekly-check';

const item = (name: string, quantity: number) =>
  ({ id: name, name, quantity, unit: 'UNIT', category: null, location: null, photo: null }) as Item;

describe('WeeklyCheck', () => {
  const answerCheck = vi.fn();
  let fixture: ComponentFixture<WeeklyCheck>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent;

  async function click(label: string): Promise<void> {
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (b: HTMLButtonElement) =>
        b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
    );
    expect(button, label).toBeTruthy();
    button.click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    // El navegador de las pruebas no los tiene.
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    answerCheck.mockReset().mockReturnValue(of({}));
    TestBed.configureTestingModule({
      providers: [{ provide: ItemsApi, useValue: { answerCheck } }],
    });
    fixture = TestBed.createComponent(WeeklyCheck);
    fixture.componentRef.setInput('questions', [
      item('Pilas', 3),
      item('Velas', 2),
      item('Sal', 1),
    ]);
    await fixture.whenStable();
    fixture.componentInstance.open();
    await fixture.whenStable();
  });

  it('answers each question with one tap', async () => {
    expect(text()).toContain('Pilas');
    await click('Sí, sigue igual');
    await click('Menos');
    await click('Quedan 1 ud.');
    await click('Ya no hay');
    expect(answerCheck.mock.calls).toEqual([
      ['Pilas', 3],
      ['Velas', 1],
      ['Sal', 0],
    ]);
    expect(text()).toContain('Hasta la semana que viene');
  });

  it('can be left for this week', async () => {
    await click('No lo sé');
    await click('Esta semana no');
    expect(answerCheck.mock.calls).toEqual([
      ['Pilas', null],
      ['Velas', null],
      ['Sal', null],
    ]);
  });

  it('stays on the question if it cannot be saved', async () => {
    answerCheck.mockReturnValue(throwError(() => new Error('sin red')));
    await click('Sí, sigue igual');
    expect(text()).toContain('Pilas');
    expect(fixture.nativeElement.querySelector('[role=alert]')).not.toBeNull();
  });
});
