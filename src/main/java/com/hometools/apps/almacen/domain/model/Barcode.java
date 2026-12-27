package com.hometools.apps.almacen.domain.model;

/** Código de barras de un producto: EAN-13, o EAN-8 en los envases pequeños. */
public record Barcode(String value) {

    private static final String FORMAT = "\\d{8}|\\d{13}";

    public Barcode {
        if (value == null || !value.matches(FORMAT)) {
            throw new DomainValidationException("barcode", "Un código de barras tiene 8 o 13 números");
        }
    }

    /** Los que empiezan por 2 los pone cada tienda, a menudo con el peso dentro: fuera de ella no dicen nada. */
    public boolean isInternal() {
        return value.startsWith("2");
    }
}
