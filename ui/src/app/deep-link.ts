/**
 * Enlace directo a un objeto: el buscador de la portada abre la app con `#objeto/<id>` (ADR-006 de VitaTools).
 *
 * El hash se lee al cargar el módulo, antes de que el inicio de sesión pueda cambiar la URL.
 */
export const initialHash = typeof location === 'undefined' ? '' : location.hash;

const LINK = /^#(objeto|repaso)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

function idFromHash(hash: string, kind: 'objeto' | 'repaso'): string | null {
  const [, found, id] = LINK.exec(hash) ?? [];
  return found?.toLowerCase() === kind ? id : null;
}

/** El id del objeto de un hash `#objeto/<uuid>`, o `null` si el hash no es un enlace a un objeto. */
export function itemIdFromHash(hash: string): string | null {
  return idFromHash(hash, 'objeto');
}

/** El id del espacio de un hash `#repaso/<uuid>`: la campana de la portada lleva así al repaso de la semana. */
export function checkedSpaceFromHash(hash: string): string | null {
  return idFromHash(hash, 'repaso');
}
