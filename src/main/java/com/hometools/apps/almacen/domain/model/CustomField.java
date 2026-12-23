package com.hometools.apps.almacen.domain.model;

import java.util.UUID;

/** Campo propio que define cada espacio, p. ej. «Número de serie» o «Garantía hasta». */
public record CustomField(UUID id, UUID spaceId, String name, FieldType type) {

    public static final int NAME_MAX = 60;
    public static final int VALUE_MAX = 500;
    public static final int MAX_PER_SPACE = 20;

    public CustomField {
        name = Text.required("name", name, NAME_MAX);
        if (type == null) {
            throw new DomainValidationException("type", "Elige el tipo del campo");
        }
    }

    /** @return el valor normalizado, o {@code null} si está vacío */
    public String normalize(String value) {
        String key = "customValues." + id;
        String text = Text.checkLength(key, Text.normalize(value), VALUE_MAX);
        if (text == null) {
            return null;
        }
        try {
            return type.parse(text);
        } catch (IllegalArgumentException e) {
            throw new DomainValidationException(key, e.getMessage());
        }
    }
}
