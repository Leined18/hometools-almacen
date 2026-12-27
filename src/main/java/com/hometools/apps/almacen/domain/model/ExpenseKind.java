package com.hometools.apps.almacen.domain.model;

/** Qué clase de gasto es, de los que no vienen de la lista de compras. */
public enum ExpenseKind {
    /** Suelto y necesario, como una reparación. */
    OTHER,
    /** Suelto y prescindible: comer fuera, un capricho. */
    EXTRA,
    /** El cobro de un {@link RecurringExpense}: se aparta del presupuesto antes que lo demás. */
    FIXED
}
