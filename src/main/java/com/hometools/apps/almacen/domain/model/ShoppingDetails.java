package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Datos editables de algo por comprar, ya normalizados y validados.
 *
 * @param category su etiqueta principal
 * @param tags     las demás etiquetas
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
        String detail,
        List<String> tags) {

    public static final int DETAIL_MAX = 120;

    public ShoppingDetails {
        name = Text.required("name", name, ItemDetails.NAME_MAX);
        Labels labels = Labels.of(category, tags);
        category = labels.main();
        tags = labels.others();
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
                name, category, newLocation, quantity, unit, price, priority, neededBy, later, list, detail, tags);
    }

    /** Las listas son las de su clase de espacio. */
    public ShoppingDetails listedFor(SpaceKind kind) {
        return new ShoppingDetails(
                name,
                category,
                location,
                quantity,
                unit,
                price,
                priority,
                neededBy,
                later,
                list.in(kind),
                detail,
                tags);
    }

    public ShoppingDetails withoutLabel(String label) {
        return new ShoppingDetails(
                name,
                Labels.isSame(category, label) ? null : category,
                location,
                quantity,
                unit,
                price,
                priority,
                neededBy,
                later,
                list,
                detail,
                Labels.without(tags, label));
    }

    static void checkQuantity(int quantity) {
        if (quantity < 1 || quantity > ItemDetails.QUANTITY_MAX) {
            throw new DomainValidationException("quantity", "Debe estar entre 1 y " + ItemDetails.QUANTITY_MAX);
        }
    }
}
