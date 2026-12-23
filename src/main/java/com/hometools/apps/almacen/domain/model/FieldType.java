package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;

/** Tipo de un campo propio. Cada uno valida y normaliza sus valores, que se guardan como texto. */
public enum FieldType {
    TEXT {
        @Override
        String parse(String value) {
            return value;
        }
    },
    NUMBER {
        @Override
        String parse(String value) {
            try {
                BigDecimal number = new BigDecimal(value.replace(',', '.'));
                if (number.precision() > MAX_DIGITS || Math.abs(number.scale()) > MAX_DIGITS) {
                    throw new IllegalArgumentException("Es un número demasiado largo");
                }
                return number.toPlainString();
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Debe ser un número");
            }
        }
    },
    DATE {
        @Override
        String parse(String value) {
            try {
                return LocalDate.parse(value).toString();
            } catch (DateTimeParseException e) {
                throw new IllegalArgumentException("Debe ser una fecha");
            }
        }
    };

    private static final int MAX_DIGITS = 20;

    /** @throws IllegalArgumentException con un mensaje para la persona si el valor no es de este tipo */
    abstract String parse(String value);
}
