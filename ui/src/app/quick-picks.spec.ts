import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { QuickPicks } from './quick-picks';

describe('QuickPicks', () => {
  let fixture: ComponentFixture<QuickPicks>;
  let control: FormControl<string>;

  async function show(values: string[], value = ''): Promise<void> {
    control = new FormControl(value, { nonNullable: true });
    fixture = TestBed.createComponent(QuickPicks);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('values', values);
    fixture.componentRef.setInput('label', 'Categorías');
    await fixture.whenStable();
  }

  const buttons = () =>
    [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
  const names = () => buttons().map((button) => button.textContent!.trim());

  it('fills the field with one tap and clears it with another', async () => {
    await show(['Comida', 'Ropa']);
    buttons()[1].click();
    await fixture.whenStable();
    expect(control.value).toBe('Ropa');
    expect(buttons()[1].getAttribute('aria-pressed')).toBe('true');
    expect(names()).toEqual(['Comida', 'Ropa']);

    buttons()[1].click();
    expect(control.value).toBe('');
  });

  it('follows what is typed, without minding accents', async () => {
    await show(['Baño', 'Cocina']);
    control.setValue('bano');
    await fixture.whenStable();
    expect(names()).toEqual(['Baño', 'Cocina']);

    control.setValue('coc');
    await fixture.whenStable();
    expect(names()).toEqual(['Cocina']);

    control.setValue('Trastero');
    await fixture.whenStable();
    expect(buttons()).toEqual([]);
  });

  it('shows a few when there are many, always with the chosen one', async () => {
    const many = Array.from({ length: 12 }, (_, i) => `Sitio ${String.fromCharCode(65 + i)}`);
    await show(many, 'Sitio L');
    expect(names()).toHaveLength(10);
    expect(names()).toContain('Sitio L');

    buttons().at(-1)!.click();
    await fixture.whenStable();
    expect(names()).toEqual(many);
  });
});
