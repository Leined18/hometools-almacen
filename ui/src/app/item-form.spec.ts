import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ItemForm } from './item-form';
import { Item, ItemInput } from './items.api';

const FIELD = { id: 'f1', name: 'Garantía', type: 'DATE' as const };

describe('ItemForm', () => {
  let fixture: ComponentFixture<ItemForm>;
  let sent: ItemInput[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(ItemForm);
    fixture.componentRef.setInput('facets', {
      categories: [],
      locations: [],
      lowCount: 0,
      expiringCount: 0,
    });
    fixture.componentRef.setInput('fields', [FIELD]);
    sent = [];
    fixture.componentInstance.submitted.subscribe((input) => sent.push(input));
    fixture.componentInstance.load(null);
    await fixture.whenStable();
  });

  async function submit(): Promise<string> {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    return fixture.nativeElement.textContent;
  }

  it('takes a category already used with one tap', async () => {
    fixture.componentRef.setInput('categories', ['Comida', 'Limpieza']);
    fixture.componentInstance.form.patchValue({ name: 'Lejía' });
    await fixture.whenStable();
    fixture.nativeElement.querySelectorAll('.pick')[1].click();
    await submit();
    expect(sent[0].category).toBe('Limpieza');

    fixture.componentInstance.form.patchValue({ category: 'comida ' });
    await submit();
    expect(sent[1].category).toBe('Comida');
  });

  it('explains what is wrong and sends nothing', async () => {
    fixture.componentInstance.form.patchValue({ quantity: '-1', price: '1,999' });

    const text = await submit();

    expect(sent).toEqual([]);
    expect(text).toContain('Este campo es obligatorio');
    expect(text).toContain('Un número entero');
    expect(text).toContain('Un precio como 12,50');
  });

  it('sends clean values: comma decimals, empty as null and only the filled custom fields', async () => {
    fixture.componentInstance.form.patchValue({ name: ' Taladro ', price: '89,9', category: ' ' });

    await submit();

    expect(sent).toEqual([
      {
        name: 'Taladro',
        category: null,
        location: null,
        notes: null,
        quantity: 1,
        unit: 'UNIT',
        minQuantity: null,
        price: 89.9,
        customValues: {},
        expiries: [],
      },
    ]);
  });

  it('measures in kilos and keeps the warning in the same unit', async () => {
    fixture.componentInstance.load({
      name: 'Harina',
      quantity: 1500,
      unit: 'GRAM',
      minQuantity: 200,
      customValues: {},
    } as unknown as Item);
    expect(fixture.componentInstance.form.value).toMatchObject({
      quantity: '1,5',
      unit: 'kg',
      minQuantity: '0,2',
    });

    await submit();

    expect(sent[0]).toMatchObject({ quantity: 1500, unit: 'GRAM', minQuantity: 200 });
  });

  it('splits what there is between dates, never more than there is', async () => {
    const add = () => fixture.nativeElement.querySelector('.expiries > button').click();
    fixture.componentInstance.load({
      name: 'Leche',
      quantity: 6,
      unit: 'UNIT',
      customValues: {},
      expiries: [{ expiresOn: '2027-01-15', quantity: 2 }],
    } as unknown as Item);
    add();
    const rows = fixture.componentInstance.form.controls.expiries;
    expect(rows.value[1]).toEqual({ expiresOn: '', amount: '4' });

    expect(await submit()).toContain('Pon la fecha');
    rows.at(1).setValue({ expiresOn: '2027-02-15', amount: '5' });
    expect(await submit()).toContain('Las fechas suman más de lo que hay');
    expect(sent).toEqual([]);

    rows.at(1).patchValue({ amount: '3' });
    await submit();
    expect(sent[0].expiries).toEqual([
      { expiresOn: '2027-01-15', quantity: 2 },
      { expiresOn: '2027-02-15', quantity: 3 },
    ]);
  });

  it('loads an item with its custom fields and shows the errors of the API', async () => {
    const item = { name: 'Horno', quantity: 2, price: 300, customValues: { f1: '2028-05-01' } };
    fixture.componentInstance.load(item as unknown as Item);
    fixture.componentRef.setInput('problem', {
      status: 400,
      message: 'Revisa los campos marcados.',
      fieldErrors: { 'customValues.f1': 'Debe ser una fecha' },
    });

    expect(await submit()).toContain('Debe ser una fecha');
    expect(sent[0]).toMatchObject({ quantity: 2, price: 300, customValues: { f1: '2028-05-01' } });
  });
});
