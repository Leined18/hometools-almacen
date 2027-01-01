package com.hometools.apps.almacen.domain.model;

/**
 * Criterios para listar los objetos de un espacio.
 *
 * @param text     palabras que deben aparecer todas (opcional)
 * @param category una de sus etiquetas, principal o no, sin distinguir mayúsculas (opcional)
 * @param location ubicación exacta, sin distinguir mayúsculas (opcional)
 * @param unplaced solo los objetos sin lugar
 * @param uncategorized solo los objetos sin categoría
 * @param onlyLow  solo los objetos de los que queda poco
 * @param expiring solo los objetos que caducan pronto o ya caducaron, primero lo más urgente
 * @param page     página empezando en 0
 * @param size     tamaño de página, entre 1 y {@link #MAX_SIZE}
 */
public record ItemSearch(
        String text,
        String category,
        String location,
        boolean unplaced,
        boolean uncategorized,
        boolean onlyLow,
        boolean expiring,
        int page,
        int size) {

    public static final int DEFAULT_SIZE = 24;
    public static final int MAX_SIZE = 100;

    public ItemSearch {
        text = Text.normalize(text);
        category = Text.normalize(category);
        location = Text.normalize(location);
        if (page < 0) {
            throw new DomainValidationException("page", "La página no puede ser negativa");
        }
        if (size < 1 || size > MAX_SIZE) {
            throw new DomainValidationException("size", "El tamaño de página debe estar entre 1 y " + MAX_SIZE);
        }
    }
}
