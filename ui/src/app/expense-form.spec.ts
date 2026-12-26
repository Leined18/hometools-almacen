import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExpenseInput } from './budget.api';
import { ExpenseForm } from './expense-form';
import { today } from './shopping-list';

describe('ExpenseForm', () => {
  let fixture: ComponentFixture<ExpenseForm>;
  let sent: ExpenseInput[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(ExpenseForm);
    fixture.componentRef.setInput('places', []);
    sent = [];
    fixture.componentInstance.submitted.subscribe((input) => sent.push(input));
    await fixture.whenStable();
  });

  async function submit(value: Record<string, string>): Promise<void> {
    fixture.componentInstance.form.patchValue(value);
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('is for today and shared unless told otherwise', async () => {
    await submit({ concept: ' Luz ', amount: '40,5' });
    expect(sent).toEqual([{ concept: 'Luz', amount: 40.5, spentOn: today(), location: null }]);
  });

  it('refuses empty amounts and future dates', async () => {
    await submit({ concept: 'Luz', amount: '0' });
    await submit({ concept: 'Luz', amount: '5', spentOn: '2999-01-01' });
    expect(sent).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('Una fecha que no sea futura');
  });
});
