/** Cómo guarda la API la cantidad: siempre un entero en unidades, gramos o mililitros. */
export type MeasureUnit = 'UNIT' | 'GRAM' | 'MILLILITER';

/** Cómo la escribe la persona. */
export type InputUnit = 'ud' | 'g' | 'kg' | 'ml' | 'l';

export const INPUT_UNITS: Record<InputUnit, { label: string; unit: MeasureUnit; factor: number }> =
  {
    ud: { label: 'uds.', unit: 'UNIT', factor: 1 },
    g: { label: 'g', unit: 'GRAM', factor: 1 },
    kg: { label: 'kg', unit: 'GRAM', factor: 1000 },
    ml: { label: 'ml', unit: 'MILLILITER', factor: 1 },
    l: { label: 'l', unit: 'MILLILITER', factor: 1000 },
  };

export const INPUT_UNIT_KEYS = Object.keys(INPUT_UNITS) as InputUnit[];

/** A qué cantidad se refiere el precio. */
export const PRICE_LABELS: Record<MeasureUnit, string> = {
  UNIT: 'por unidad',
  GRAM: 'por kilo',
  MILLILITER: 'por litro',
};

export const MAX_QUANTITY = 1_000_000;

/** La unidad más cómoda para enseñar una cantidad: 1500 g se leen como 1,5 kg. */
export function inputUnitFor(quantity: number, unit: MeasureUnit): InputUnit {
  if (unit === 'UNIT') return 'ud';
  const large = quantity >= 1000;
  return unit === 'GRAM' ? (large ? 'kg' : 'g') : large ? 'l' : 'ml';
}

export function toAmount(quantity: number, unit: InputUnit): string {
  return String(quantity / INPUT_UNITS[unit].factor).replace('.', ',');
}

/** La cantidad escrita, en la unidad de la API; `null` si no es válida. */
export function parseAmount(text: string, unit: InputUnit): number | null {
  if (!/^\d+([.,]\d+)?$/.test(text.trim())) {
    return null;
  }
  const quantity = Number(text.trim().replace(',', '.')) * INPUT_UNITS[unit].factor;
  // 1,001 × 1000 no da un entero exacto en coma flotante.
  const whole = Math.round(quantity);
  return Math.abs(quantity - whole) < 1e-6 && whole <= MAX_QUANTITY ? whole : null;
}

export function formatQuantity(quantity: number, unit: MeasureUnit): string {
  if (unit === 'UNIT') {
    return `${quantity} ${quantity === 1 ? 'ud.' : 'uds.'}`;
  }
  const shown = inputUnitFor(quantity, unit);
  return `${toAmount(quantity, shown)} ${shown}`;
}

/** Lo que suma o resta un toque: una unidad, o 100 gramos o mililitros. */
export const stepSize = (unit: MeasureUnit): number => (unit === 'UNIT' ? 1 : 100);

/** Lo que cuesta esa cantidad, en euros. */
export function costOf(price: number | null, quantity: number, unit: MeasureUnit): number | null {
  return price === null
    ? null
    : Math.round((price * 100 * quantity) / (unit === 'UNIT' ? 1 : 1000)) / 100;
}

export const PRICE_PATTERN = /^\d{1,7}([.,]\d{1,2})?$/;

export function parsePrice(text: string): number | null {
  return text.trim() === '' ? null : Number(text.trim().replace(',', '.'));
}

export function toPrice(value: number | null | undefined): string {
  return value?.toFixed(2).replace('.', ',') ?? '';
}
