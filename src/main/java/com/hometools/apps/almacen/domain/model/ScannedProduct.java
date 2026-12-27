package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;

/**
 * Lo que se sabe de un código de barras.
 *
 * @param name  cómo se llama; {@code null} si no se sabe
 * @param unit  en qué se mide
 * @param category su categoría; {@code null} si no tiene o es nuevo
 * @param location dónde se guarda; {@code null} si no está colocado o es nuevo
 * @param price lo que costó la última vez, por unidad, kilo o litro; {@code null} si no se sabe
 * @param known ya se guardó antes en este almacén
 */
public record ScannedProduct(
        String name, MeasureUnit unit, String category, String location, BigDecimal price, boolean known) {

    /** Ya se guardó antes en este almacén. */
    public static ScannedProduct of(ItemDetails item) {
        return new ScannedProduct(item.name(), item.unit(), item.category(), item.location(), item.price(), true);
    }

    /** Nuevo aquí, con el nombre que le da el catálogo, si lo conoce. */
    public static ScannedProduct unknown(String name) {
        return new ScannedProduct(name, MeasureUnit.UNIT, null, null, null, false);
    }
}
