package com.hometools.apps.almacen.domain.model;

/** Reglas comunes para los textos que llegan de fuera. */
final class Text {

    private Text() {}

    /** Quita espacios en los extremos; un texto vacío pasa a {@code null}. */
    static String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.strip();
        return trimmed.isEmpty() ? null : trimmed;
    }

    static String required(String field, String value, int max) {
        String text = normalize(value);
        if (text == null) {
            throw new DomainValidationException(field, "Este campo es obligatorio");
        }
        return checkLength(field, text, max);
    }

    static String checkLength(String field, String value, int max) {
        if (value != null && value.length() > max) {
            throw new DomainValidationException(field, "Admite como máximo " + max + " caracteres");
        }
        return value;
    }
}
