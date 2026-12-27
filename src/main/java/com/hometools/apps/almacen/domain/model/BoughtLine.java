package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;

/**
 * Una línea de un tique: algo que ya se compró.
 *
 * @param service es un servicio, como una reparación: se paga, pero no se guarda en el almacén
 * @param total lo pagado por toda la línea; {@code null} si no se sabe
 * @param barcode su código de barras, para reconocerlo la próxima vez; {@code null} si no se leyó
 */
public record BoughtLine(
        String name, int quantity, MeasureUnit unit, BigDecimal total, boolean service, Barcode barcode) {

    /** Las que caben en un tique. */
    public static final int MAX_PER_RECEIPT = 100;

    public BoughtLine {
        name = Text.required("name", name, ItemDetails.NAME_MAX);
        ShoppingDetails.checkQuantity(quantity);
        unit = unit == null ? MeasureUnit.UNIT : unit;
        total = Money.check("total", total);
    }
}
