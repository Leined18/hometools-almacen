import { IconName } from './icon';
import { SpaceKind } from './spaces.api';

/** Lo que cambia entre una casa y una empresa: las palabras, los ejemplos y con qué se empieza. */
export interface Context {
  name: string;
  icon: IconName;
  spaceExample: string;
  /** Cómo se llama la sección de lo que hay. */
  items: string;
  firstItem: string;
  /** Si interesa saber lo que vale lo que hay. */
  showsStockValue: boolean;
  itemExample: string;
  categoryExample: string;
  placeExample: string;
  placesHint: string;
  /** Se ofrecen aunque aún no haya nada en ellas. */
  categories: readonly string[];
  /** Se ofrecen mientras no haya ninguno. */
  places: readonly string[];
  merchantExample: string;
  budget: {
    amountExample: string;
    /** En qué se va lo que queda tras los gastos fijos. */
    goods: string;
    merchants: string;
    fixedHint: string;
    fixedExample: string;
    /** Los gastos `EXTRA`. */
    extras: string;
    addExtra: string;
    extrasHint: string;
    isExtra: string;
    extraExample: string;
    othersHint: string;
    otherExample: string;
  };
}

const CONTEXTS: Record<SpaceKind, Context> = {
  HOME: {
    name: 'Casa',
    icon: 'home',
    spaceExample: 'Mi casa',
    items: 'Objetos',
    firstItem: 'Aún no hay objetos. Empieza por algo que siempre acabas buscando.',
    showsStockValue: false,
    itemExample: 'Taladro',
    categoryExample: 'Herramientas',
    placeExample: 'Garaje, estantería 2',
    placesHint: 'Dónde guardas las cosas, como «Cocina» o «Baño».',
    categories: ['Comida', 'Limpieza', 'Higiene personal', 'Ropa'],
    places: ['Cocina', 'Despensa', 'Baño', 'Dormitorio', 'Garaje'],
    merchantExample: 'Mercadona, el taller…',
    budget: {
      amountExample: '400',
      goods: 'Para comida y productos',
      merchants: 'Gasto por comercio',
      fixedHint: 'El alquiler, el wifi, el teléfono…',
      fixedExample: 'Wifi',
      extras: 'Caprichos y extras',
      addExtra: 'Apuntar capricho',
      extrasHint: 'Comer fuera, salir, un regalo… Aquí verás cuánto se va en ello cada mes.',
      isExtra: 'Es un capricho o un extra, como comer fuera',
      extraExample: 'Cena fuera',
      othersHint: 'Los demás que no vienen de la lista de compras, como una reparación.',
      otherExample: 'Fontanero',
    },
  },
  BUSINESS: {
    name: 'Empresa',
    icon: 'building',
    spaceExample: 'Mi empresa',
    items: 'Existencias',
    firstItem: 'Aún no hay existencias. Empieza por lo que no te puede faltar.',
    showsStockValue: true,
    itemExample: 'Caja de cartón 40 × 30',
    categoryExample: 'Envases y embalaje',
    placeExample: 'Almacén, estantería 2',
    placesHint: 'Dónde guardas las cosas, como «Almacén» o «Oficina».',
    categories: [
      'Productos',
      'Materias primas',
      'Envases y embalaje',
      'Papelería',
      'Limpieza',
      'Herramientas',
    ],
    places: ['Almacén', 'Tienda', 'Oficina', 'Taller', 'Furgoneta'],
    merchantExample: 'El mayorista, la imprenta…',
    budget: {
      amountExample: '2000',
      goods: 'Para compras',
      merchants: 'Gasto por proveedor',
      fixedHint: 'El alquiler del local, la luz, el seguro, la gestoría…',
      fixedExample: 'Alquiler del local',
      extras: 'Imprevistos',
      addExtra: 'Apuntar imprevisto',
      extrasHint: 'Una avería, un envío urgente… Aquí verás cuánto se va en ello cada mes.',
      isExtra: 'Es un imprevisto, como una avería',
      extraExample: 'Reparar la persiana',
      othersHint: 'Los demás que no vienen de las listas de compras, como la publicidad.',
      otherExample: 'Anuncio en prensa',
    },
  },
};

export const contextOf = (kind: SpaceKind): Context => CONTEXTS[kind];
