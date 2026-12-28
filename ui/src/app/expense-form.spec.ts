import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExpenseInput, RecurringExpenseInput } from './budget.api';
import { ExpenseForm } from './expense-form';
import { chargeDates } from './recurring';
import { today } from './shopping-list';

describe('ExpenseForm', () => {
  let fixture: ComponentFixture<ExpenseForm>;
  let sent: ExpenseInput[];
  let repeated: RecurringExpenseInput[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(ExpenseForm);
    fixture.componentRef.setInput('places', []);
    fixture.componentRef.setInput('kind', 'HOME');
    sent = [];
    fixture.componentInstance.submitted.subscribe((input) => sent.push(input));
    repeated = [];
    fixture.componentInstance.repeated.subscribe((input) => repeated.push(input));
    await fixture.whenStable();
  });

  async function submit(value: Record<string, string>): Promise<void> {
    fixture.componentInstance.form.patchValue(value);
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('is for today and shared unless told otherwise', async () => {
    await submit({ concept: ' Luz ', amount: '40,5' });
    expect(sent).toEqual([
      { concept: 'Luz', amount: 40.5, spentOn: today(), location: null, kind: 'OTHER' },
    ]);
  });

  it('speaks of a business in a business', async () => {
    const form = fixture.nativeElement as HTMLElement;
    expect(form.textContent).toContain('capricho');
    fixture.componentRef.setInput('kind', 'BUSINESS');
    await fixture.whenStable();
    expect(form.textContent).not.toContain('capricho');
    expect(form.textContent).toContain('imprevisto');
  });

  it('opens ready for a treat or for a monthly bill', async () => {
    fixture.componentInstance.reset(null, 'EXTRA');
    await submit({ concept: 'Cena', amount: '25' });
    expect(sent[0].kind).toBe('EXTRA');

    fixture.componentInstance.reset(null, 'FIXED');
    await submit({ concept: 'Alquiler', amount: '600' });
    expect(sent).toHaveLength(1);
    expect(repeated[0].everyMonths).toBe(1);
  });

  it('refuses empty amounts and future dates', async () => {
    await submit({ concept: 'Luz', amount: '0' });
    await submit({ concept: 'Luz', amount: '5', spentOn: '2999-01-01' });
    expect(sent).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('Una fecha que no sea futura');
  });

  it('can repeat, starting on a day still to come', async () => {
    const { max } = chargeDates(false);
    await submit({ concept: 'Wifi', amount: '30', everyMonths: '1', spentOn: max });
    expect(sent).toEqual([]);
    expect(repeated).toEqual([
      { concept: 'Wifi', amount: 30, everyMonths: 1, nextOn: max, location: null },
    ]);
  });

  it('cannot start repeating before today', async () => {
    const now = new Date();
    for (const days of [1, 7]) {
      const past = today(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
      await submit({ concept: 'Wifi', amount: '30', everyMonths: '1', spentOn: past });
    }
    expect(repeated).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('Hoy o una fecha posterior');

    await submit({ spentOn: today() });
    expect(repeated).toHaveLength(1);
  });

  it('changes a recurring one only from the next charge', async () => {
    const { max } = chargeDates(true);
    const wifi = { concept: 'Wifi', amount: 30.5, everyMonths: 2, nextOn: max, location: null };
    fixture.componentInstance.reset({ id: 'w', ...wifi });
    await submit({ spentOn: today() });
    expect(repeated).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('a partir de mañana');

    await submit({ spentOn: max });
    expect(repeated).toEqual([wifi]);
    expect(fixture.nativeElement.textContent).not.toContain('solo esta vez');
  });
});
