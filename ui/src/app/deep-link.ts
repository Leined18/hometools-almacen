/**
 * Enlace directo a un objeto: el buscador de la portada abre la app con `#objeto/<id>` (ADR-006 de VitaTools).
 *
 * El hash se lee al cargar el módulo, antes de que el inicio de sesión pueda cambiar la URL.
 */
export const initialHash = typeof location === 'undefined' ? '' : location.hash;

const ITEM_LINK = /^#objeto\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** El id del objeto de un hash `#objeto/<uuid>`, o `null` si el hash no es un enlace a un objeto. */
export function itemIdFromHash(hash: string): string | null {
  return ITEM_LINK.exec(hash)?.[1] ?? null;
}
