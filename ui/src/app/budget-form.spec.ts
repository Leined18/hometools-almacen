import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BudgetForm } from './budget-form';
import { BudgetInput, MonthBudget } from './budget.api';

describe('BudgetForm', () => {
  let fixture: ComponentFixture<BudgetForm>;
  let sent: BudgetInput[];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(BudgetForm);
    fixture.componentRef.setInput('spaceId', 's1');
    fixture.componentRef.setInput('kind', 'HOME');
    fixture.componentRef.setInput('places', [
      { id: 'k', name: 'Cocina' },
      { id: 'b', name: 'Baño' },
    ]);
    fixture.componentRef.setInput('current', {
      budget: 400,
      shares: [
        { placeId: 'k', name: 'Cocina', percentage: 60 },
        { placeId: null, name: null, percentage: 40 },
      ],
    } as MonthBudget);
    sent = [];
    fixture.componentInstance.submitted.subscribe((input) => sent.push(input));
    await fixture.whenStable();
  });

  async function type(selector: string, value: string): Promise<void> {
    const input = fixture.nativeElement.querySelector(selector);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('starts from what is saved and leaves out the places at zero', async () => {
    await submit();
    expect(sent).toEqual([{ amount: 400, shares: [{ placeId: 'k', percentage: 60 }] }]);
  });

  it('keeps the rest as common while typing', async () => {
    await type('#share-b', '25');
    expect(fixture.nativeElement.querySelector('output').textContent).toBe('15');
    expect(fixture.nativeElement.querySelector('.common .money').textContent).toContain('60');
  });

  it('refuses to share out more than there is', async () => {
    await type('#share-b', '41');
    await submit();
    expect(sent).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('Te pasas del 100 %: quita 1 %');
  });

  it('needs an amount above zero', async () => {
    await type('[name=amount]', '0');
    await submit();
    expect(sent).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('Un importe mayor que cero');
  });

  it('proposes a split from what is usually spent, without saving it', async () => {
    fixture.nativeElement.querySelector('fieldset .button').click();
    TestBed.inject(HttpTestingController)
      .expectOne('api/v1/spaces/s1/budget/suggestion?amount=400')
      .flush([
        { placeId: 'k', percentage: 45 },
        { placeId: 'b', percentage: 10 },
      ]);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('output').textContent).toBe('45');
    expect(sent).toEqual([]);
  });
});
