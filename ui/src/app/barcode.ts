/** Un código leído en una foto. */
export interface ReadCode {
  /** Como lo llama el lector: `EAN13`, `QRCode`, `Code128`… */
  format: string;
  text: string;
}

/** Lo que dice el código de un tique. */
export interface ReceiptCode {
  /** Lo que lo distingue de otros tiques. */
  text: string;
  /** AAAA-MM-DD. */
  date: string | null;
  total: number | null;
}

const PRODUCT = /^(?:EAN13|EAN8|UPCA)$/;
const LINEAR = /^(?:EAN|UPC|Code|ITF|Codabar|DataBar)/;
/** Los más cortos suelen ser rayas mal leídas. */
const MIN_LENGTH = 8;
/** Verificación de facturas de Hacienda (VERI*FACTU) y de las haciendas vascas (TicketBAI). */
const TAX_HOST =
  /(?:^|\.)(?:agenciatributaria\.gob\.es|aeat\.es|batuz\.eus|gipuzkoa\.eus|araba\.eus)$/;
const AMOUNT = /^-?\d{1,7}(?:\.\d{1,2})?$/;

/** Los productos de una foto, sin repetir. Los de Estados Unidos tienen 12 números: son un EAN-13 que empieza por 0. */
export function productsIn(codes: ReadCode[]): string[] {
  return [
    ...new Set(
      codes.filter(({ format }) => PRODUCT.test(format)).map(({ text }) => fullLength(text)),
    ),
  ];
}

const fullLength = (text: string) => (text.length === 12 ? `0${text}` : text);

/**
 * El código que identifica el tique. Vale el QR de Hacienda, que trae la fecha y el total, o si no el de barras. Otros QR
 * no: suelen ser encuestas o publicidad, iguales en todos los tiques.
 */
export function receiptCodeIn(codes: ReadCode[]): ReceiptCode | null {
  for (const { text } of codes) {
    const invoice = invoiceIn(text);
    if (invoice) return invoice;
  }
  const [longest] = codes
    .filter(({ format, text }) => LINEAR.test(format) && text.length >= MIN_LENGTH)
    .sort((a, b) => b.text.length - a.text.length);
  return longest ? { text: longest.text, date: null, total: null } : null;
}

function invoiceIn(text: string): ReceiptCode | null {
  if (!URL.canParse(text)) return null;
  const { hostname, searchParams: data } = new URL(text);
  if (!TAX_HOST.test(hostname)) return null;
  // VERI*FACTU: fecha=20-12-2026&importe=8.38. TicketBAI: id=TBAI-<NIF>-201226-…&i=8.38
  const date =
    /^(\d{2})-(\d{2})-(\d{4})$/.exec(data.get('fecha') ?? '') ??
    /^TBAI-[^-]+-(\d{2})(\d{2})(\d{2})-/.exec(data.get('id') ?? '');
  const amount = data.get('importe') ?? data.get('i') ?? '';
  return {
    text,
    date: date && `${date[3].padStart(4, '20')}-${date[2]}-${date[1]}`,
    total: AMOUNT.test(amount) ? Number(amount) : null,
  };
}

/** Huella SHA-256 en hexadecimal: basta para reconocer el tique sin guardar lo que dice su código. */
export async function fingerprint(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
