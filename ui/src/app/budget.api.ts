import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

/** Presupuesto, gasto y lista; en negativo cuando no llega. */
export interface Balance {
  budget: number | null;
  spent: number;
  /** Lo que costaría la lista de este mes. */
  listed: number;
  available: number | null;
  /** Lo que quedaría al comprar toda la lista. */
  afterList: number | null;
}

/** Cuentas de un lugar con parte propia; sin nombre, las de lo común. */
export interface BudgetShare extends Balance {
  placeId: string | null;
  name: string | null;
  percentage: number;
}

/** Las cuentas de un mes. De los meses pasados solo hay gasto. */
export interface MonthBudget extends Balance {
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

export interface BudgetInput {
  amount: number;
  shares: { placeId: string; percentage: number }[];
}

export interface ExpenseInput {
  concept: string;
  amount: number;
  location: string | null;
  /** AAAA-MM-DD. */
  spentOn: string;
}

export interface Expense extends ExpenseInput {
  id: string;
  receiptId: string | null;
}

/** Cliente de la API del presupuesto. Sin mes, el actual. */
@Injectable({ providedIn: 'root' })
export class BudgetApi {
  private readonly http = inject(HttpClient);
  private readonly base = 'api/v1';

  month(spaceId: string, month: string | null = null): Observable<MonthBudget> {
    return this.http.get<MonthBudget>(this.url(spaceId, 'budget'), { params: inMonth(month) });
  }

  save(spaceId: string, input: BudgetInput): Observable<void> {
    return this.http.put<void>(this.url(spaceId, 'budget'), input);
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

  private url(spaceId: string, resource: string): string {
    return `${this.base}/spaces/${spaceId}/${resource}`;
  }
}

function inMonth(month: string | null): HttpParams {
  return month ? new HttpParams().set('month', month) : new HttpParams();
}
