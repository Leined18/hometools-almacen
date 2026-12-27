package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;

/**
 * Una línea de un tique: algo que ya se compró.
 *
 * @param service es un servicio, como una reparación: se paga, pero no se guarda en el almacén
 * @param total lo pagado por toda la línea; {@code null} si no se sabe
 * @param category su categoría; {@code null} para dejar la que tenga
 * @param location dónde se guarda; {@code null} para dejarlo donde esté
 * @param barcode su código de barras, para reconocerlo la próxima vez; {@code null} si no se leyó
 */
public record BoughtLine(
        String name,
        int quantity,
        MeasureUnit unit,
        BigDecimal total,
        boolean service,
        String category,
        String location,
        Barcode barcode) {

    /** Las que caben en un tique. */
    public static final int MAX_PER_RECEIPT = 100;

    public BoughtLine {
        name = Text.required("name", name, ItemDetails.NAME_MAX);
        ShoppingDetails.checkQuantity(quantity);
        unit = unit == null ? MeasureUnit.UNIT : unit;
        category = Text.checkLength("category", Text.normalize(category), ItemDetails.CATEGORY_MAX);
        location = Text.checkLength("location", Text.normalize(location), ItemDetails.LOCATION_MAX);
        total = Money.check("total", total);
    }
}
