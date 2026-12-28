package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Datos editables de algo por comprar, ya normalizados y validados.
 *
 * @param price    precio estimado por unidad, kilo o litro; {@code null} si no se sabe
 * @param neededBy fecha límite (opcional)
 * @param later    es para más adelante: no cuenta en la compra de este mes
 * @param detail   talla, medidas o modelo (opcional)
 */
public record ShoppingDetails(
        String name,
        String category,
        String location,
        int quantity,
        MeasureUnit unit,
        BigDecimal price,
        Priority priority,
        LocalDate neededBy,
        boolean later,
        ShoppingList list,
        String detail) {

    public static final int DETAIL_MAX = 120;

    public ShoppingDetails {
        name = Text.required("name", name, ItemDetails.NAME_MAX);
        category = Text.checkLength("category", Text.normalize(category), ItemDetails.CATEGORY_MAX);
        location = Text.checkLength("location", Text.normalize(location), ItemDetails.LOCATION_MAX);
        checkQuantity(quantity);
        unit = unit == null ? MeasureUnit.UNIT : unit;
        price = Money.check("price", price);
        priority = priority == null ? Priority.NORMAL : priority;
        list = list == null ? ShoppingList.GROCERIES : list;
        detail = Text.checkLength("detail", Text.normalize(detail), DETAIL_MAX);
    }

    /** Lo que costará, o {@code null} si no hay precio. */
    public BigDecimal estimate() {
        return unit.cost(price, quantity);
    }

    public ShoppingDetails withLocation(String newLocation) {
        return new ShoppingDetails(
                name, category, newLocation, quantity, unit, price, priority, neededBy, later, list, detail);
    }

    /** Las listas son las de su clase de espacio. */
    public ShoppingDetails listedFor(SpaceKind kind) {
        return new ShoppingDetails(
                name, category, location, quantity, unit, price, priority, neededBy, later, list.in(kind), detail);
    }

    static void checkQuantity(int quantity) {
        if (quantity < 1 || quantity > ItemDetails.QUANTITY_MAX) {
            throw new DomainValidationException("quantity", "Debe estar entre 1 y " + ItemDetails.QUANTITY_MAX);
        }
    }
}
