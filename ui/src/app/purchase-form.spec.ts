import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_FACETS } from './items.api';
import { PurchaseForm } from './purchase-form';
import { PurchaseInput, ShoppingEntry } from './shopping.api';

describe('PurchaseForm', () => {
  let fixture: ComponentFixture<PurchaseForm>;
  let sent: PurchaseInput[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(PurchaseForm);
    fixture.componentRef.setInput('facets', NO_FACETS);
    fixture.componentRef.setInput('kind', 'HOME');
    sent = [];
    fixture.componentInstance.submitted.subscribe((input) => sent.push(input));
    fixture.componentInstance.load({
      quantity: 1500,
      unit: 'GRAM',
      price: 2,
      estimate: 3,
      location: 'Cocina',
    } as ShoppingEntry);
    await fixture.whenStable();
  });

  async function type(field: string, value: string): Promise<void> {
    const input = fixture.nativeElement.querySelector(`[formControlName=${field}]`);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('only needs a confirmation', async () => {
    await submit();
    expect(sent).toEqual([{ quantity: 1500, total: 3, location: 'Cocina', expiresOn: null }]);
  });

  it('follows the quantity until someone types what they paid', async () => {
    await type('amount', '2');
    expect(fixture.componentInstance.form.value.total).toBe('4,00');

    await type('total', '3,50');
    await type('amount', '1');
    await submit();
    expect(sent).toEqual([{ quantity: 1000, total: 3.5, location: 'Cocina', expiresOn: null }]);
  });

  it('keeps when it expires', async () => {
    await type('expiresOn', '2027-01-15');
    await submit();
    expect(sent[0].expiresOn).toBe('2027-01-15');
  });

  it('does not buy nothing', async () => {
    await type('amount', '0');
    await submit();
    expect(sent).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('Una cantidad mayor que cero');
  });
});
