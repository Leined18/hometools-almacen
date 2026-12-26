package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Cómo se mide un objeto. La cantidad es siempre un entero; el precio va por unidad, por kilo o por litro. */
public enum MeasureUnit {
    UNIT(1, null, null),
    GRAM(1000, "g", "kg"),
    MILLILITER(1000, "ml", "l");

    /** Cuánta cantidad cubre el precio. También es lo que se compra si nadie dice cuánto. */
    private final int priceQuantity;

    private final String small;
    private final String large;

    MeasureUnit(int priceQuantity, String small, String large) {
        this.priceQuantity = priceQuantity;
        this.small = small;
        this.large = large;
    }

    public int priceQuantity() {
        return priceQuantity;
    }

    /** @return lo que cuesta esa cantidad, o {@code null} si no hay precio */
    public BigDecimal cost(BigDecimal price, int quantity) {
        return price == null
                ? null
                : price.multiply(BigDecimal.valueOf(quantity))
                        .divide(BigDecimal.valueOf(priceQuantity), 2, RoundingMode.HALF_UP);
    }

    /** El precio por unidad, kilo o litro que sale de lo pagado. */
    public BigDecimal priceFrom(BigDecimal total, int quantity) {
        return total.multiply(BigDecimal.valueOf(priceQuantity))
                .divide(BigDecimal.valueOf(quantity), 2, RoundingMode.HALF_UP);
    }

    /** Para leerla: «3 uds.», «200 g», «1,5 kg». */
    public String format(int quantity) {
        if (this == UNIT) {
            return quantity + (quantity == 1 ? " ud." : " uds.");
        }
        if (quantity < priceQuantity) {
            return quantity + " " + small;
        }
        BigDecimal amount = BigDecimal.valueOf(quantity)
                .divide(BigDecimal.valueOf(priceQuantity))
                .stripTrailingZeros();
        return amount.toPlainString().replace('.', ',') + " " + large;
    }
}
