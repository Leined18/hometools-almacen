import { IconName } from './icon';
import { sameText } from './pictogram';
import { ShoppingEntry, ShoppingList } from './shopping.api';
import { SpaceKind } from './spaces.api';

export interface ListInfo {
  id: ShoppingList;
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

/** Las clases de limpieza están también en `ShoppingList.java`, que repone con ellas. */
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

/** Los nombres de las clases de oficina, limpieza y equipos están también en `ShoppingList.java`, que repone con ellos. */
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

/** Las listas de compras y sus clases (ADR-0011 y ADR-0012). El orden es el de la pantalla: la primera es la habitual. */
export const listsFor = (kind: SpaceKind): readonly ListInfo[] =>
  kind === 'HOME' ? HOME_LISTS : BUSINESS_LISTS;

export function listInfo(id: ShoppingList, kind: SpaceKind): ListInfo {
  const lists = listsFor(kind);
  return lists.find((list) => list.id === id) ?? lists[0];
}

/**
 * Las clases de una lista: las propuestas y las que ya se usan en ella. En la primera también las del almacén, menos las
 * que son de otra lista.
 */
export function classesOf(
  list: ShoppingList,
  kind: SpaceKind,
  entries: readonly ShoppingEntry[],
  stocked: readonly string[] = [],
): string[] {
  const has = (names: readonly string[], name: string) => names.some((n) => sameText(n, name));
  const lists = listsFor(kind);
  const names = [...listInfo(list, kind).categories];
  const add = (name: string | null) => {
    if (name && !has(names, name)) {
      names.push(name);
    }
  };
  entries.filter((entry) => entry.list === list).forEach((entry) => add(entry.category));
  if (list === lists[0].id) {
    const others = lists.slice(1).flatMap((other) => other.categories);
    stocked.filter((name) => !has(others, name)).forEach(add);
  }
  return names;
}
