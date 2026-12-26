/** Meses como AAAA-MM. */
export function shiftMonth(month: string, by: number): string {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** «diciembre de 2026». */
export function monthName(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return new Date(year, number - 1).toLocaleDateString('es', { month: 'long', year: 'numeric' });
}
