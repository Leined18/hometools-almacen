package com.hometools.apps.almacen.domain.model;

/**
 * Lo que dice de un producto el catálogo público.
 *
 * @param name  cómo se llama; {@code null} si no lo dice
 * @param photo su foto en JPEG; {@code null} si no tiene o no se pudo traer
 * @param complete si contestó a todo; {@code false} si merece la pena volver a preguntarle
 */
public record CatalogProduct(String name, byte[] photo, boolean complete) {

    public static final CatalogProduct UNKNOWN = new CatalogProduct(null, null, true);
    /** No contesta. */
    public static final CatalogProduct UNAVAILABLE = new CatalogProduct(null, null, false);
}
