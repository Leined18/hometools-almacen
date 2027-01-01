import { IconName, isIcon } from './icon';
import { sameText } from './pictogram';
import { ShoppingEntry, SpaceList } from './shopping.api';
import { SpaceKind } from './spaces.api';

export interface ListInfo {
  /** El código de su plantilla. */
  id: string;
  name: string;
  icon: IconName;
  /** Un ejemplo para apuntar. */
  example: string;
  /** Qué conviene saber antes de comprarlo, y un ejemplo. */
  detail: string;
  detailExample: string;
  /** Las clases con las que empieza. Se pueden escribir otras. */
  categories: readonly string[];
}

/** Las clases de limpieza están también en `ListTemplate.java`, que repone con ellas. */
const HOME_LISTS: readonly ListInfo[] = [
  {
    id: 'GROCERIES',
    name: 'Comida y utensilios',
    icon: 'basket',
    example: 'Leche',
    detail: 'Marca o detalle',
    detailExample: 'Sin lactosa',
    categories: [
      'Comida',
      'Utensilios de cocina',
      'Sartenes y ollas',
      'Cuchillos',
      'Vajilla',
      'Vasos y copas',
      'Cubiertos',
      'Para guardar',
      'Electrodomésticos',
    ],
  },
  {
    id: 'CLEANING',
    name: 'Limpieza y hogar',
    icon: 'drop',
    example: 'Detergente',
    detail: 'Marca o formato',
    detailExample: 'Para ropa de color, 3 litros',
    categories: [
      'Limpieza',
      'Higiene personal',
      'Lavandería',
      'Papel y bolsas',
      'Botiquín',
      'Para el hogar',
    ],
  },
  {
    id: 'CLOTHES',
    name: 'Ropa',
    icon: 'shirt',
    example: 'Camisa blanca',
    detail: 'Talla y color',
    detailExample: 'Talla M, azul',
    categories: [
      'Camisetas y camisas',
      'Pantalones',
      'Abrigos',
      'Calzado',
      'Ropa interior',
      'Deporte',
      'Complementos',
    ],
  },
  {
    id: 'FURNITURE',
    name: 'Muebles',
    icon: 'sofa',
    example: 'Mesa de comedor',
    detail: 'Medidas',
    detailExample: '160 × 90 cm',
    categories: ['Salón', 'Dormitorio', 'Cocina', 'Baño', 'Despacho', 'Exterior', 'Iluminación'],
  },
  {
    id: 'OTHER',
    name: 'Otros',
    icon: 'gift',
    example: 'Regalo de cumpleaños',
    detail: 'Modelo o detalle',
    detailExample: 'El de tapa dura',
    categories: ['Regalos', 'Tecnología', 'Libros', 'Bricolaje', 'Mascotas', 'Viajes'],
  },
];

/** Los nombres de las clases de oficina, limpieza y equipos están también en `ListTemplate.java`, que repone con ellos. */
const BUSINESS_LISTS: readonly ListInfo[] = [
  {
    id: 'STOCK',
    name: 'Mercancía',
    icon: 'parcel',
    example: 'Cajas de cartón',
    detail: 'Referencia o formato',
    detailExample: 'Ref. 1042, pack de 25',
    categories: ['Productos', 'Materias primas', 'Envases y embalaje'],
  },
  {
    id: 'OFFICE',
    name: 'Oficina',
    icon: 'folder',
    example: 'Folios A4',
    detail: 'Marca o modelo',
    detailExample: '80 g, paquete de 500',
    categories: ['Papelería', 'Tinta y tóner', 'Impresos y etiquetas', 'Cafetería'],
  },
  {
    id: 'CLEANING',
    name: 'Limpieza y seguridad',
    icon: 'drop',
    example: 'Guantes de nitrilo',
    detail: 'Talla o formato',
    detailExample: 'Talla M, caja de 100',
    categories: ['Limpieza', 'Higiene', 'Ropa de trabajo', 'Protección', 'Botiquín'],
  },
  {
    id: 'EQUIPMENT',
    name: 'Equipos y herramientas',
    icon: 'tool',
    example: 'Lector de códigos',
    detail: 'Modelo o medidas',
    detailExample: 'Inalámbrico, USB',
    categories: ['Herramientas', 'Maquinaria', 'Informática', 'Mobiliario', 'Recambios'],
  },
  {
    id: 'OTHER',
    name: 'Otros',
    icon: 'gift',
    example: 'Tarjetas de visita',
    detail: 'Modelo o detalle',
    detailExample: '500 unidades, mate',
    categories: ['Publicidad', 'Regalos a clientes', 'Eventos', 'Viajes'],
  },
];

/** Las listas que se proponen (ADR-0011, ADR-0012 y ADR-0016). La primera es la principal, con la que se empieza. */
export const listsFor = (kind: SpaceKind): readonly ListInfo[] =>
  kind === 'HOME' ? HOME_LISTS : BUSINESS_LISTS;

/** Las que caben en un espacio. */
export const MAX_LISTS = 12;

/** Lo que se sabe de una lista del espacio: su nombre y lo que le toque por su plantilla, si la tiene. */
export function listInfo({ code, name, icon }: SpaceList, kind: SpaceKind): ListInfo {
  const template = listsFor(kind).find((list) => list.id === code) ?? {
    example: 'Lo primero',
    detail: 'Detalle',
    detailExample: 'Marca, talla o modelo',
    categories: [],
  };
  return { ...template, id: code, name, icon: isIcon(icon) ? icon : 'basket' };
}

/** Todas las etiquetas de algo: primero la que lo agrupa. */
export const labelsIn = ({ category, tags }: Pick<ShoppingEntry, 'category' | 'tags'>): string[] =>
  [category ?? [], tags ?? []].flat();

/** Las etiquetas en uso entre unas compras, con cuántas llevan cada una. Las que no se usan no salen. */
export function labelsUsed(entries: readonly ShoppingEntry[]): { name: string; count: number }[] {
  const used: { name: string; count: number }[] = [];
  for (const label of entries.flatMap(labelsIn)) {
    const known = used.find(({ name }) => sameText(name, label));
    if (known) known.count++;
    else used.push({ name: label, count: 1 });
  }
  return used.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Las que se ofrecen al apuntar en una lista: las que ya se usan en ella o, si no hay ninguna, las de su plantilla. */
export function labelsToPick(list: ListInfo, entries: readonly ShoppingEntry[]): string[] {
  const used = labelsUsed(entries.filter((entry) => entry.list === list.id));
  return used.length > 0 ? used.map(({ name }) => name) : [...list.categories];
}
