import type { InputUnit } from './units';

/** Una línea leída del tique, lista para revisar. */
export interface ReadLine {
  name: string;
  /** Cantidad como la escribiría la persona, en `unit`. */
  amount: number;
  unit: InputUnit;
  /** Lo pagado por la línea entera; `null` si no se pudo leer. */
  total: number | null;
  /** Parece un servicio, no un objeto. */
  service: boolean;
}

export interface ReadReceipt {
  lines: ReadLine[];
  /** El total que pone el tique: sirve para saber si falta o sobra algo. */
  total: number | null;
  /** Cuándo se compró, AAAA-MM-DD. */
  date: string | null;
  /** El comercio: lo que pone arriba del todo. */
  merchant: string | null;
}

const LETTERS = /\p{L}{2,}/u;
/** Un importe al final de la línea, con la letra del IVA o el símbolo del euro detrás. */
const PRICE_AT_END =
  /(?:^|\s)(-?\s?\d{1,4}\s?[.,]\s?\d{2}\s?-?)\s*(?:€|EUR|[A-E*])?\s*(?:[A-E*])?\s*$/i;
const TOTAL = /^\W*(?:total|importe total|a pagar)(?!\s+(?:art|uds|unid|ahorr|desc|iva))/i;
/** Desde aquí ya no hay compras: pago, impuestos y despedida. */
const FOOTER =
  /\b(?:tarjeta|efectivo|cambio|entregado|i\.?v\.?a|base imponible|cuota|visa|mastercard)\b/i;
/** Lo que no es una compra aunque acabe en un importe. */
const NOISE =
  /\b(?:sub-?total|c\.?i\.?f|n\.?i\.?f|tel[eé]?f?|factura|fecha|importe|descripci[oó]n|art[ií]culo|precio)\b/i;
const DISCOUNT = /\b(?:dto|desc|descuento|promo\w*|ahorro|cup[oó]n|oferta|rebaja)\b/i;
/** Palabras que casi siempre son un servicio. Solo es una propuesta: la persona lo cambia si no lo es. */
const SERVICE =
  /\b(?:servicio|reparaci[oó]n|mano de obra|env[ií]o|parking|aparcamiento|estacionamiento|corte de pelo|peluquer[ií]a|lavado|instalaci[oó]n|revisi[oó]n|entrada|menú)(?!\p{L})/iu;
/** «, S.A.U.» o «S.L.» y lo que siga, como el CIF. */
const COMPANY = /[\s,]+s\.?\s?[al]\.?(?:\s?u\.?)?(?![\p{L}\d]).*$/iu;
const DATE = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/;
/** El peso de lo que se vende suelto. Los litros no: «agua 1,5 L» es el tamaño de la botella. */
const WEIGHT = /(\d{1,3}\s?[.,]\s?\d{1,3})\s*kg\b/i;
/** «2 x 0,89», «0,89 x 2», «2 ud», «2 uds x 0,89». */
const TIMES = /(?:^|\s)(\d{1,3})\s*(?:ud|uds|un|unid)?\.?\s*[x×*]\s*\(?\s*\d{1,4}[.,]\d{2}/i;
const TIMES_AFTER = /\d{1,4}[.,]\d{2}\s*(?:€|EUR)?\s*[x×*]\s*(\d{1,3})(?![.,\d])/i;
const UNITS = /(?:^|\s)(\d{1,3})\s*(?:ud|uds|unid)\b\.?/i;
/** Un importe al que el lector le quitó la coma. */
const BROKEN_PRICE = /\s\d{1,4}$/;
const LEADING = /^(\d{1,3})\s*[x×*]?\s+(?=\S*\p{L})/iu;

function toNumber(text: string): number {
  return Number(text.replace(/\s/g, '').replace(',', '.'));
}

/** El importe del final; los descuentos llevan el signo delante o detrás. */
function priceOf(text: string): number {
  const amount = toNumber(text.replace(/-/g, ''));
  return text.includes('-') ? -amount : amount;
}

const cents = (value: number) => Math.round(value * 100) / 100;

/** «LECHE ENTERA» → «Leche entera». */
function toName(text: string): string {
  const clean = text
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\d]+|[^\p{L}\d)%]+$/gu, '')
    .toLocaleLowerCase('es');
  return (clean.charAt(0).toLocaleUpperCase('es') + clean.slice(1)).slice(0, 120);
}

/** Cuánto se compró y lo que queda del texto al quitarlo. */
function quantityIn(text: string): { amount: number; unit: InputUnit; rest: string } | null {
  // «1,99 €/kg» es un precio, no un peso: el peso va siempre pegado a su medida.
  const weight = WEIGHT.exec(text);
  if (weight && toNumber(weight[1]) > 0) {
    return { amount: toNumber(weight[1]), unit: 'kg', rest: text.slice(0, weight.index) };
  }
  for (const pattern of [TIMES, TIMES_AFTER, UNITS]) {
    const found = pattern.exec(text);
    if (found && Number(found[1]) > 0) {
      return { amount: Number(found[1]), unit: 'ud', rest: text.slice(0, found.index) };
    }
  }
  return null;
}

/** El nombre del comercio, si la línea parece uno: sin números, que son la dirección, el teléfono o el CIF. */
function merchantIn(line: string): string | null {
  const name = line.replace(COMPANY, '');
  return !NOISE.test(name) && !/\d/.test(name) && /\p{L}{3,}/u.test(name)
    ? toName(name) || null
    : null;
}

function dateIn(text: string): string | null {
  const found = DATE.exec(text);
  if (!found) return null;
  const [day, month] = [Number(found[1]), Number(found[2])];
  const year = found[3].length === 2 ? 2000 + Number(found[3]) : Number(found[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : null;
}

/**
 * Traduce el texto de un tique a compras. Cada tienda lo escribe a su manera, pero casi todas ponen un nombre, a veces
 * una cantidad y el importe al final; el peso o «2 x 0,89» puede ir en la línea de al lado. Lo que no se entiende se
 * deja fuera: la persona lo revisa, y el total del tique avisa de que falta algo.
 */
export function parseReceipt(text: string): ReadReceipt {
  const lines: ReadLine[] = [];
  let total: number | null = null;
  let date: string | null = null;
  let merchant: string | null = null;
  /** Un nombre sin importe: suele estar en la línea siguiente. */
  let pending: string | null = null;

  /** Guarda el nombre que esperaba su importe, si lo hay. */
  const push = (name: string, amount: number, unit: InputUnit, paid: number | null) =>
    lines.push({ name: toName(name), amount, unit, total: paid, service: SERVICE.test(name) });
  const complete = (paid: number | null, amount = 1, unit: InputUnit = 'ud') => {
    if (pending) {
      push(pending.replace(LEADING, ''), amount, unit, paid);
    }
    pending = null;
  };
  /** El que se queda sin importe solo es una compra si acaba en un número: si no, era un título o publicidad. */
  const abandon = () => {
    if (pending && lines.length > 0 && BROKEN_PRICE.test(pending)) {
      pending = pending.replace(BROKEN_PRICE, '');
      complete(null);
    }
    pending = null;
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[|_~]/g, ' ').replace(/\s+/g, ' ').trim();
    date ??= dateIn(line);
    if (total !== null || !line) continue;
    if (merchant === null && lines.length === 0 && !PRICE_AT_END.test(line)) {
      merchant = merchantIn(line);
      if (merchant) continue;
    }

    const price = PRICE_AT_END.exec(line);
    if (TOTAL.test(line)) {
      abandon();
      if (price && lines.length > 0) total = priceOf(price[1]);
      continue;
    }
    if (FOOTER.test(line) || NOISE.test(line) || DATE.test(line)) {
      abandon();
      continue;
    }
    const text = price ? line.slice(0, price.index).trim() : line;
    const last = lines.at(-1);

    if (price && (priceOf(price[1]) < 0 || DISCOUNT.test(text))) {
      if (last && last.total !== null) {
        last.total = Math.max(0, cents(last.total - Math.abs(priceOf(price[1]))));
      }
      continue;
    }

    const quantity = quantityIn(text);
    const leading = LEADING.exec(text);
    let name = quantity ? quantity.rest : text;
    if (leading) name = name.slice(leading[0].length);
    // Los precios por unidad que quedan entre el nombre y el importe.
    name = name.replace(/\s\(?\d{1,4}\s?[.,]\s?\d{2}\b.*$/, '').trim();
    const named = LETTERS.test(name);

    if (!price) {
      if (quantity && !named && last && !pending) {
        // El detalle va debajo de su compra, que ya tenía el importe.
        [last.amount, last.unit] = [quantity.amount, quantity.unit];
      } else if (quantity && !named) {
        complete(null, quantity.amount, quantity.unit);
      } else {
        abandon();
        pending = named ? text : null;
      }
      continue;
    }
    if (!named) {
      if (pending) {
        complete(priceOf(price[1]), quantity?.amount, quantity?.unit);
      } else if (quantity && last) {
        [last.amount, last.unit] = [quantity.amount, quantity.unit];
      }
      continue;
    }
    abandon();
    push(
      name,
      quantity?.amount ?? (leading ? Math.max(1, Number(leading[1])) : 1),
      quantity?.unit ?? 'ud',
      priceOf(price[1]),
    );
  }
  if (total === null) abandon();
  return { lines, total, date, merchant };
}

/** Lo que suman las líneas con importe. */
export function sumOf(totals: (number | null)[]): number {
  return cents(totals.reduce<number>((sum, total) => sum + (total ?? 0), 0));
}

/** ¿Cuadran las líneas con el total del tique? Entonces casi seguro que se leyó bien. */
export function matches({ lines, total }: ReadReceipt): boolean {
  return total !== null && sumOf(lines.map((line) => line.total)) === total;
}
