import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, EMPTY, forkJoin, Observable, of, switchMap } from 'rxjs';
import { BudgetForm } from './budget-form';
import {
  BudgetApi,
  BudgetInput,
  BudgetShare,
  Expense,
  ExpenseInput,
  MerchantTotal,
  MonthBudget,
  RecurringExpense,
  RecurringExpenseInput,
} from './budget.api';
import { Dialog } from './dialog';
import { ExpenseForm } from './expense-form';
import { Icon } from './icon';
import { monthName, shiftMonth } from './months';
import { ReceiptDialog } from './receipt-dialog';
import { pictogramFor } from './pictogram';
import { toUiProblem, UiProblem } from './problem';
import { frequencyLabel, monthlyCost } from './recurring';
import { today } from './shopping-list';
import { Place, Space, SpacesApi } from './spaces.api';

/** Cuánto se ha gastado este mes, cuánto queda y si llega para la lista. Avisa, nunca impide comprar. */
@Component({
  selector: 'ht-budget',
  imports: [BudgetForm, CurrencyPipe, DatePipe, Dialog, ExpenseForm, Icon, ReceiptDialog],
  templateUrl: './budget.html',
  styleUrl: './budget.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Budget {
  readonly space = input.required<Space>();

  private readonly api = inject(BudgetApi);
  private readonly spacesApi = inject(SpacesApi);
  private readonly budgetDialog = viewChild.required<Dialog>('budgetDialog');
  private readonly expenseDialog = viewChild.required<Dialog>('expenseDialog');
  private readonly receipts = viewChild.required(ReceiptDialog);
  private readonly expenseForm = viewChild.required(ExpenseForm);

  private readonly spaceId = computed(() => this.space().id);
  private readonly refresh = signal(0);
  /** `null` = el actual, que lo decide la API. */
  private readonly month = signal<string | null>(null);
  protected readonly isCurrent = computed(() => this.month() === null);
  private currentMonth = '';

  protected readonly monthName = monthName;
  protected readonly abs = Math.abs;
  protected readonly pictogram = pictogramFor;
  protected readonly frequency = frequencyLabel;
  protected readonly owner = computed(() => this.space().role === 'OWNER');
  protected readonly data = signal<MonthBudget | null>(null);
  protected readonly expenses = signal<Expense[]>([]);
  protected readonly recurring = signal<RecurringExpense[]>([]);
  protected readonly recurringCost = computed(() => monthlyCost(this.recurring()));
  /** El recurrente que se está cambiando; `null` al apuntar un gasto nuevo. */
  protected readonly changing = signal<RecurringExpense | null>(null);
  protected readonly places = signal<Place[]>([]);
  protected readonly merchants = signal<MerchantTotal[]>([]);
  protected readonly problem = signal<UiProblem | null>(null);
  protected readonly dialogProblem = signal<UiProblem | null>(null);
  protected readonly expenseProblem = signal<string | null>(null);
  protected readonly editing = signal(false);
  protected readonly deleting = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly announcement = signal('');

  /** Qué parte del presupuesto se ha gastado, para el anillo. Nunca pasa del 100 %. */
  protected readonly spentPercent = computed(() => {
    const d = this.data();
    if (!d?.budget) return null;
    const percent = Math.round((d.spent / d.budget) * 100);
    return { used: Math.min(percent, 100), full: d.spent > d.budget };
  });

  /** Lo que falta en las cuentas porque no se sabe el importe. */
  protected readonly missing = computed(() => {
    const d = this.data();
    if (!d) return [];
    return [
      ...(d.unpricedBought > 0 ? [`${things(d.unpricedBought, 'compra')} sin importe`] : []),
      ...(d.unpricedListed > 0 && d.budget !== null
        ? [`${things(d.unpricedListed, 'cosa')} de la lista sin precio`]
        : []),
    ];
  });

  constructor() {
    combineLatest([
      toObservable(this.spaceId),
      toObservable(this.month),
      toObservable(this.refresh),
    ])
      .pipe(
        switchMap(([id, month]) =>
          forkJoin([
            this.api.month(id, month),
            this.api.expenses(id, month),
            this.api.recurring(id),
            this.spacesApi.places(id).pipe(catchError(() => of([]))),
            this.api.merchants(id, month ?? today().slice(0, 7)).pipe(catchError(() => of([]))),
          ]).pipe(
            catchError((err) => {
              this.problem.set(toUiProblem(err));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(([data, expenses, recurring, places, merchants]) => {
        this.problem.set(null);
        if (this.isCurrent()) {
          this.currentMonth = data.month;
        }
        this.data.set(data);
        this.expenses.set(expenses);
        this.recurring.set(recurring);
        this.places.set(places);
        this.merchants.set(merchants.filter((merchant) => merchant.total > 0));
      });
  }

  protected reload(): void {
    this.refresh.update((n) => n + 1);
  }

  protected move(by: number): void {
    const month = shiftMonth(this.month() ?? this.currentMonth, by);
    this.deleting.set(null);
    this.month.set(month >= this.currentMonth ? null : month);
  }

  /** Parte gastada, de 0 a 100. */
  protected used(share: BudgetShare): number {
    if (share.spent === 0) return 0;
    return share.budget ? Math.min((share.spent / share.budget) * 100, 100) : 100;
  }

  protected openBudget(): void {
    this.dialogProblem.set(null);
    this.editing.set(true);
    this.budgetDialog().open();
  }

  protected saveBudget(input: BudgetInput): void {
    this.run(this.api.save(this.spaceId(), input), this.budgetDialog(), 'Presupuesto guardado');
  }

  protected removeBudget(): void {
    this.run(this.api.remove(this.spaceId()), this.budgetDialog(), 'Presupuesto quitado');
  }

  protected openExpense(recurring: RecurringExpense | null = null): void {
    this.dialogProblem.set(null);
    this.changing.set(recurring);
    this.expenseForm().reset(recurring);
    this.expenseDialog().open();
  }

  protected addExpense(input: ExpenseInput): void {
    this.run(
      this.api.addExpense(this.spaceId(), input),
      this.expenseDialog(),
      `${input.concept}: gasto apuntado`,
    );
  }

  protected saveRecurring(input: RecurringExpenseInput): void {
    const changing = this.changing();
    this.run(
      changing
        ? this.api.updateRecurring(changing.id, input)
        : this.api.addRecurring(this.spaceId(), input),
      this.expenseDialog(),
      `${input.concept}: gasto recurrente guardado`,
    );
  }

  protected openReceipt(expense: Expense): void {
    if (expense.receiptId) {
      this.receipts().view(expense.concept, expense.receiptId);
    } else {
      this.receipts().attach(expense.concept, { expenseIds: [expense.id] });
    }
  }

  protected receiptChanged(message: string): void {
    this.announcement.set(message);
    this.reload();
  }

  protected removeExpense(expense: Expense): void {
    this.confirmRemoval(this.api.removeExpense(expense.id), `${expense.concept}: gasto borrado`);
  }

  protected removeRecurring(expense: RecurringExpense): void {
    this.confirmRemoval(
      this.api.removeRecurring(expense.id),
      `${expense.concept}: ya no se repetirá`,
    );
  }

  private confirmRemoval(request$: Observable<void>, message: string): void {
    this.busy.set(true);
    this.expenseProblem.set(null);
    request$.subscribe({
      next: () => {
        this.busy.set(false);
        this.deleting.set(null);
        this.announcement.set(message);
        this.reload();
      },
      error: (err) => {
        this.busy.set(false);
        this.expenseProblem.set(toUiProblem(err).message);
        this.reload();
      },
    });
  }

  private run(request$: Observable<unknown>, dialog: Dialog, message: string): void {
    this.busy.set(true);
    this.dialogProblem.set(null);
    request$.subscribe({
      next: () => {
        this.busy.set(false);
        dialog.close();
        this.announcement.set(message);
        this.reload();
      },
      error: (err) => {
        this.busy.set(false);
        this.dialogProblem.set(toUiProblem(err));
      },
    });
  }
}

function things(count: number, name: string): string {
  return `${count} ${name}${count === 1 ? '' : 's'}`;
}
