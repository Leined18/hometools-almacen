package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;

/**
 * Lo gastado en un lugar durante un periodo.
 *
 * @param location {@code null} si no se apuntó ninguno
 * @param fixed    la parte de {@code total} que son gastos fijos
 * @param unpriced compras de las que no se sabe el importe
 */
public record Spending(String location, BigDecimal total, BigDecimal fixed, long unpriced) {

    public Spending {
        total = total == null ? BigDecimal.ZERO : total;
        fixed = fixed == null ? BigDecimal.ZERO : fixed;
    }

    /** Compras: ninguna es un gasto fijo. */
    public Spending(String location, BigDecimal total, long unpriced) {
        this(location, total, BigDecimal.ZERO, unpriced);
    }
}
