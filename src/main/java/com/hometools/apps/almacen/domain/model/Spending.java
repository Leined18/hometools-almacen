package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;

/**
 * Lo gastado en un lugar durante un periodo.
 *
 * @param location {@code null} si no se apuntó ninguno
 * @param unpriced compras de las que no se sabe el importe
 */
public record Spending(String location, BigDecimal total, long unpriced) {

    public Spending {
        total = total == null ? BigDecimal.ZERO : total;
    }
}
