import { Expiry } from './items.api';
import { today } from './shopping-list';

/** Con estos días o menos, «caduca pronto». El mismo aviso que usa el filtro de la API. */
const WARNING_DAYS = 7;

/** Días que faltan para una fecha AAAA-MM-DD; en negativo si ya pasó. */
function daysUntil(date: string): number {
  return Math.round((Date.parse(date) - Date.parse(today())) / 86_400_000);
}

/** Caduca pronto o ya caducó. */
export function isExpiring(item: { expiries: Expiry[] }): boolean {
  return item.expiries.length > 0 && daysUntil(item.expiries[0].expiresOn) <= WARNING_DAYS;
}

/** «Caduca mañana»; vacío si aún falta. */
export function expiryLabel(date: string): string {
  const days = daysUntil(date);
  if (days < 0) return 'Caducado';
  if (days === 0) return 'Caduca hoy';
  if (days === 1) return 'Caduca mañana';
  return days <= WARNING_DAYS ? `Caduca en ${days} días` : '';
}
