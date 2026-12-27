package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;

/**
 * Lo gastado en un comercio.
 *
 * @param total cero si de él solo hay referencias o compras sin importe
 */
public record MerchantTotal(String name, BigDecimal total) {

    public MerchantTotal {
        total = total == null ? BigDecimal.ZERO : total;
    }
}
