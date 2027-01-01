import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ItemForm } from './item-form';
import { Item, ItemInput, NO_FACETS } from './items.api';

const FIELD = { id: 'f1', name: 'Garantía', type: 'DATE' as const };

describe('ItemForm', () => {
  let fixture: ComponentFixture<ItemForm>;
  let sent: ItemInput[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(ItemForm);
    fixture.componentRef.setInput('facets', NO_FACETS);
    fixture.componentRef.setInput('kind', 'HOME');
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

  it('takes as many labels as wanted, and the first one groups it', async () => {
    fixture.componentRef.setInput('categories', ['Comida', 'Limpieza']);
    fixture.componentInstance.form.patchValue({ name: 'Lejía' });
    await fixture.whenStable();
    fixture.nativeElement.querySelectorAll('ht-tag-picker .pick')[1].click();
    await fixture.whenStable();
    const text = fixture.nativeElement.querySelector('ht-tag-picker input') as HTMLInputElement;
    const type = (value: string) => {
      text.value = value;
      text.dispatchEvent(new Event('input'));
    };
    type('nivel1');
    text.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    // Lo que queda escrito sin pulsar Intro también se guarda, como ya estaba escrito.
    type('comida ');
    await submit();
    expect(sent[0]).toMatchObject({ category: 'Limpieza', tags: ['nivel1', 'Comida'] });
  });

  it('says how much of the budget of the month it is', async () => {
    fixture.componentRef.setInput('budget', {
      budget: 400,
      shares: [{ placeId: 'p1', name: 'Cocina', percentage: 15 }],
    });
    fixture.componentInstance.form.patchValue({ quantity: '2', price: '10', location: 'cocina' });
    await fixture.whenStable();
    const hint = () => fixture.nativeElement.querySelector('.weight').textContent;
    expect(hint()).toContain('el 5 % de tu presupuesto');
    expect(hint()).toContain('recibe ahora el 15 %');

    fixture.componentInstance.form.patchValue({ location: 'Garaje' });
    await fixture.whenStable();
    expect(hint()).toContain('le tocaría un 5 %');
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
    fixture.componentInstance.form.patchValue({ name: ' Taladro ', price: '89,9' });

    await submit();

    expect(sent).toEqual([
      {
        name: 'Taladro',
        category: null,
        tags: [],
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
