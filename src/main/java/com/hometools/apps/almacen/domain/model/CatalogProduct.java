package com.hometools.apps.almacen.domain.model;

/**
 * Lo que dice de un producto el catálogo público.
 *
 * @param name  cómo se llama; {@code null} si no lo dice
 * @param photo su foto en JPEG; {@code null} si no tiene o no se pudo traer
 */
public record CatalogProduct(String name, byte[] photo) {

    public static final CatalogProduct UNKNOWN = new CatalogProduct(null, null);
}
