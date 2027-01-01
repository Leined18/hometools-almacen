import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

/** Presupuesto, gasto y lista; en negativo cuando no llega. */
export interface Balance {
  budget: number | null;
  /** Todo, también los fijos ya cobrados. */
  spent: number;
  /** Gastos fijos del mes, cobrados o no. */
  fixed: number;
  /** Con lo que se cuenta para comida y productos: el presupuesto sin los fijos. */
  spendable: number | null;
  /** La parte de los fijos que aún se cobrará. */
  upcoming: number;
  /** Lo que costaría la lista de este mes. */
  listed: number;
  /** Lo que queda de `spendable`. */
  available: number | null;
  /** Lo que quedaría al comprar toda la lista. */
  afterList: number | null;
}

/** Cuentas de un lugar con parte propia; sin nombre, las de lo común. */
export interface BudgetShare extends Balance {
  placeId: string | null;
  name: string | null;
  percentage: number;
  /** Lo que no se gastó en los meses anteriores. */
  saved: number;
  /** Con lo que cuenta: lo que le queda este mes más lo ahorrado. */
  disposable: number;
}

/** Las cuentas de un mes. */
export interface MonthBudget extends Balance {
  /** Falso cuando empieza un mes y aún vale el presupuesto del anterior. */
  confirmed: boolean;
  /** Lo que no se gastó en los meses anteriores. */
  saved: number;
  /** AAAA-MM. */
  month: string;
  /** Compras sin importe: no están en lo gastado. */
  unpricedBought: number;
  /** Cosas de la lista sin precio: no están en la previsión. */
  unpricedListed: number;
  /** Gasto medio de los tres meses completos anteriores. */
  average: number | null;
  shares: BudgetShare[];
  places: { name: string | null; total: number }[];
}

/** Lo gastado en un comercio; cero si de él solo hay referencias. */
export interface MerchantTotal {
  name: string;
  total: number;
}

export interface BudgetInput {
  amount: number;
  shares: { placeId: string; percentage: number }[];
}

/** EXTRA: caprichos y salidas. FIXED: el cobro de uno que se repite, que apunta la API. */
export type ExpenseKind = 'OTHER' | 'EXTRA' | 'FIXED';

export interface ExpenseInput {
  concept: string;
  amount: number;
  location: string | null;
  /** AAAA-MM-DD. */
  spentOn: string;
  kind: ExpenseKind;
}

export interface Expense extends ExpenseInput {
  id: string;
  receiptId: string | null;
}

/** Un gasto que se repite, como el wifi. */
export interface RecurringExpenseInput {
  concept: string;
  amount: number;
  location: string | null;
  everyMonths: number;
  /** El próximo cobro, AAAA-MM-DD. */
  nextOn: string;
}

export interface RecurringExpense extends RecurringExpenseInput {
  id: string;
}

/** Cliente de la API del presupuesto. Sin mes, el actual. */
@Injectable({ providedIn: 'root' })
export class BudgetApi {
  private readonly http = inject(HttpClient);
  private readonly base = 'api/v1';

  month(spaceId: string, month: string | null = null): Observable<MonthBudget> {
    return this.http.get<MonthBudget>(this.url(spaceId, 'budget'), { params: inMonth(month) });
  }

  /** Los comercios, de más a menos gasto. Sin mes, desde siempre. */
  merchants(spaceId: string, month: string | null = null): Observable<MerchantTotal[]> {
    return this.http.get<MerchantTotal[]>(this.url(spaceId, 'merchants'), {
      params: inMonth(month),
    });
  }

  save(spaceId: string, input: BudgetInput): Observable<void> {
    return this.http.put<void>(this.url(spaceId, 'budget'), input);
  }

  /** El reparto que saldría de lo que se ha ido gastando en cada lugar. */
  suggestion(spaceId: string, amount: number): Observable<BudgetInput['shares']> {
    const params = new HttpParams().set('amount', amount);
    return this.http.get<BudgetInput['shares']>(this.url(spaceId, 'budget/suggestion'), { params });
  }

  remove(spaceId: string): Observable<void> {
    return this.http.delete<void>(this.url(spaceId, 'budget'));
  }

  expenses(spaceId: string, month: string | null = null): Observable<Expense[]> {
    return this.http.get<Expense[]>(this.url(spaceId, 'expenses'), { params: inMonth(month) });
  }

  addExpense(spaceId: string, input: ExpenseInput): Observable<Expense> {
    return this.http.post<Expense>(this.url(spaceId, 'expenses'), input);
  }

  removeExpense(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/expenses/${id}`);
  }

  recurring(spaceId: string): Observable<RecurringExpense[]> {
    return this.http.get<RecurringExpense[]>(this.url(spaceId, 'recurring-expenses'));
  }

  addRecurring(spaceId: string, input: RecurringExpenseInput): Observable<RecurringExpense> {
    return this.http.post<RecurringExpense>(this.url(spaceId, 'recurring-expenses'), input);
  }

  updateRecurring(id: string, input: RecurringExpenseInput): Observable<RecurringExpense> {
    return this.http.put<RecurringExpense>(`${this.base}/recurring-expenses/${id}`, input);
  }

  removeRecurring(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/recurring-expenses/${id}`);
  }

  private url(spaceId: string, resource: string): string {
    return `${this.base}/spaces/${spaceId}/${resource}`;
  }
}

function inMonth(month: string | null): HttpParams {
  return month ? new HttpParams().set('month', month) : new HttpParams();
}
