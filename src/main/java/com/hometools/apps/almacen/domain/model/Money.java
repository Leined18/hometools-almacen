package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;

/** Reglas comunes para los importes en euros. */
final class Money {

    static final BigDecimal MAX = new BigDecimal("9999999.99");

    private Money() {}

    /** @return el importe con dos decimales, o {@code null} si no hay */
    static BigDecimal check(String field, BigDecimal value) {
        if (value == null) {
            return null;
        }
        if (value.signum() < 0 || value.compareTo(MAX) > 0) {
            throw new DomainValidationException(field, "Debe estar entre 0 y " + MAX);
        }
        if (value.stripTrailingZeros().scale() > 2) {
            throw new DomainValidationException(field, "Como mucho dos decimales");
        }
        return value.setScale(2);
    }

    /** Como {@link #check}, para importes obligatorios mayores que cero. */
    static BigDecimal positive(String field, BigDecimal value) {
        if (value == null || value.signum() == 0) {
            throw new DomainValidationException(field, "Indica un importe mayor que cero");
        }
        return check(field, value);
    }
}
