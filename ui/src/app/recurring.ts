import { RecurringExpense } from './budget.api';
import { today } from './shopping-list';

/** Cada cuántos meses se puede repetir un gasto. */
export const FREQUENCIES = [
  { months: 1, label: 'Cada mes' },
  { months: 2, label: 'Cada 2 meses' },
  { months: 3, label: 'Cada 3 meses' },
  { months: 6, label: 'Cada 6 meses' },
  { months: 12, label: 'Cada año' },
];

export function frequencyLabel(months: number): string {
  return FREQUENCIES.find((frequency) => frequency.months === months)?.label ?? '';
}

/** Lo que suponen al mes, repartiendo los que no son mensuales. */
export function monthlyCost(expenses: RecurringExpense[]): number {
  return expenses.reduce((sum, expense) => sum + expense.amount / expense.everyMonths, 0);
}

/** Fechas que admite la API: uno nuevo puede incluir el cobro ya pasado de este mes; al cambiarlo, solo los que vienen. */
export function chargeDates(editing: boolean, now = new Date()): { min: string; max: string } {
  const [year, month, day] = [now.getFullYear(), now.getMonth(), now.getDate()];
  return {
    min: today(editing ? new Date(year, month, day + 1) : new Date(year, month, 1)),
    max: today(new Date(year + 1, month, day)),
  };
}
