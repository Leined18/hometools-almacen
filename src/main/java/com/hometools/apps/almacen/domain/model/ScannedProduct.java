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
 * @param photo la foto que ya tiene guardada; {@code null} si no tiene
 * @param catalogPhoto la del catálogo, en JPEG, si no tiene ninguna guardada; {@code null} si tampoco la hay
 * @param known ya se guardó antes en este almacén
 */
public record ScannedProduct(
        String name,
        MeasureUnit unit,
        String category,
        String location,
        BigDecimal price,
        PhotoRef photo,
        byte[] catalogPhoto,
        boolean known) {

    /** Ya se guardó antes en este almacén. */
    public static ScannedProduct of(Item item, byte[] catalogPhoto) {
        ItemDetails d = item.details();
        return new ScannedProduct(
                d.name(), d.unit(), d.category(), d.location(), d.price(), item.photo(), catalogPhoto, true);
    }

    /** Nuevo aquí: solo lo que diga el catálogo. */
    public static ScannedProduct of(CatalogProduct product) {
        return new ScannedProduct(product.name(), MeasureUnit.UNIT, null, null, null, null, product.photo(), false);
    }
}
