import { IconName } from './icon';

/** Qué dibujo lleva un objeto o un lugar según las palabras que tenga. Gana la primera fila que coincida. */
const WORDS: [IconName, RegExp][] = [
  ['pot', /sarten|\bolla|cuchill|vajill|cubiert|utensili/],
  ['cup', /bebid|leche|cafe|zumo|vino|cervez|refresc|infusion|\bte\b/],
  ['bath', /bano|aseo|higien|champu|jabon|cosmet|dient/],
  ['drop', /limpi|deterg|lejia|lavand|colada/],
  [
    'food',
    /comid|aliment|despens|nevera|congelad|cocin|lacte|fruta|verdura|carne|pescad|\bpan\b|aceite|arroz|\bpasta\b|tomate|huevo|queso|yogur/,
  ],
  ['helmet', /protecc|guante|\bcascos?\b|\bepis?\b/],
  ['crate', /materias? prima|recambi|repuest|\bpiezas?\b/],
  ['parcel', /envase|embalaj|mercanc|paquet|\bcajas?\b|carton/],
  ['tool', /herramient|ferreter|taller|garaje|bricolaj|taladr|tornill|maquin/],
  ['bolt', /electr|bombill|ilumin|tecnolog|\bpilas?\b|cable|informat|\bluz\b/],
  [
    'shirt',
    /ropa|textil|armario|vestid|zapat|calzad|camis|pantalon|abrigo|complement|deporte|uniforme/,
  ],
  ['gift', /regal/],
  ['bed', /dormitori|habitacion|\bcama|sabana|manta/],
  ['folder', /oficin|papeler|document|despacho|folio|\btinta\b|toner|impres|etiquet|publicid/],
  ['sofa', /salon|mueble|sofa|mobiliar/],
  ['home', /hogar|casa/],
];

/** Mira los textos en orden: el primero que diga algo decide. */
export function pictogramFor(...texts: (string | null | undefined)[]): IconName {
  for (const text of texts) {
    const plain = fold(text ?? '');
    const found = WORDS.find(([, words]) => words.test(plain));
    if (found) {
      return found[0];
    }
  }
  return 'box';
}

/** Un color de los `count` que hay, siempre el mismo para el mismo texto. */
export function toneOf(text: string, count: number): number {
  let sum = 0;
  for (const char of fold(text)) {
    sum = (sum * 31 + char.codePointAt(0)!) % 9973;
  }
  return sum % count;
}

/** Iguales sin contar mayúsculas, tildes ni espacios alrededor. */
export function sameText(a: string, b: string): boolean {
  return fold(a).trim() === fold(b).trim();
}

export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Color del recuadro de un objeto o un lugar (`data-tone` en styles.css). */
export function tileTone(text: string): number {
  return toneOf(text, 6);
}
