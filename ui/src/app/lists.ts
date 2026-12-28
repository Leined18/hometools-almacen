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

/** Las listas de compras y sus clases (ADR-0011). El orden es el de la pantalla. */
export const LISTS: readonly ListInfo[] = [
  {
    id: 'GROCERIES',
    name: 'Comida y hogar',
    icon: 'basket',
    example: 'Leche',
    detail: 'Marca o detalle',
    detailExample: 'Sin lactosa',
    categories: ['Comida', 'Limpieza', 'Higiene personal'],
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
    id: 'KITCHENWARE',
    name: 'Utensilios de cocina',
    icon: 'pot',
    example: 'Sartén',
    detail: 'Tamaño o material',
    detailExample: '28 cm, acero',
    categories: [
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

export const listInfo = (id: ShoppingList): ListInfo => LISTS.find((list) => list.id === id)!;

/** Un negocio no empieza con las clases de una casa. */
export function suggested(list: ShoppingList, kind: SpaceKind): readonly string[] {
  return list === 'GROCERIES' && kind === 'BUSINESS' ? [] : listInfo(list).categories;
}

/**
 * Las clases de una lista: las propuestas y las que ya se usan en ella. En la de comida y hogar también las del almacén,
 * menos las que son de otra lista.
 */
export function classesOf(
  list: ShoppingList,
  kind: SpaceKind,
  entries: readonly ShoppingEntry[],
  stocked: readonly string[] = [],
): string[] {
  const has = (names: readonly string[], name: string) => names.some((n) => sameText(n, name));
  const names = [...suggested(list, kind)];
  const add = (name: string | null) => {
    if (name && !has(names, name)) {
      names.push(name);
    }
  };
  entries.filter((entry) => entry.list === list).forEach((entry) => add(entry.category));
  if (list === 'GROCERIES') {
    const others = LISTS.filter((other) => other.id !== list).flatMap((other) => other.categories);
    stocked.filter((name) => !has(others, name)).forEach(add);
  }
  return names;
}
