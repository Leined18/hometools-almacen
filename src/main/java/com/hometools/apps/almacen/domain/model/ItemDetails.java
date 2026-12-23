package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

/**
 * Datos editables de un objeto, ya normalizados y validados. Los textos vacíos se guardan como {@code null}.
 *
 * @param minQuantity  con esta cantidad o menos, «queda poco»; {@code null} para no avisar
 * @param price        precio por unidad, en euros
 * @param customValues valores de los campos propios del espacio, por id de campo
 */
public record ItemDetails(
        String name,
        String category,
        String location,
        String notes,
        int quantity,
        Integer minQuantity,
        BigDecimal price,
        Map<UUID, String> customValues) {

    public static final int NAME_MAX = 120;
    public static final int CATEGORY_MAX = 80;
    public static final int LOCATION_MAX = 120;
    public static final int NOTES_MAX = 1000;
    public static final int QUANTITY_MAX = 1_000_000;
    private static final BigDecimal PRICE_MAX = new BigDecimal("9999999.99");

    public ItemDetails {
        name = Text.required("name", name, NAME_MAX);
        category = Text.checkLength("category", Text.normalize(category), CATEGORY_MAX);
        location = Text.checkLength("location", Text.normalize(location), LOCATION_MAX);
        notes = Text.checkLength("notes", Text.normalize(notes), NOTES_MAX);
        checkQuantity("quantity", quantity);
        if (minQuantity != null) {
            checkQuantity("minQuantity", minQuantity);
        }
        price = checkPrice(price);
        customValues = Map.copyOf(customValues);
    }

    public boolean isLow() {
        return minQuantity != null && quantity <= minQuantity;
    }

    public ItemDetails withQuantity(int newQuantity) {
        return new ItemDetails(name, category, location, notes, newQuantity, minQuantity, price, customValues);
    }

    public ItemDetails withoutField(UUID fieldId) {
        Map<UUID, String> remaining = new TreeMap<>(customValues);
        remaining.remove(fieldId);
        return new ItemDetails(name, category, location, notes, quantity, minQuantity, price, remaining);
    }

    private static void checkQuantity(String field, int value) {
        if (value < 0) {
            throw new DomainValidationException(field, "No puede ser menor que cero");
        }
        if (value > QUANTITY_MAX) {
            throw new DomainValidationException(field, "Como máximo " + QUANTITY_MAX);
        }
    }

    private static BigDecimal checkPrice(BigDecimal value) {
        if (value == null) {
            return null;
        }
        if (value.signum() < 0 || value.compareTo(PRICE_MAX) > 0) {
            throw new DomainValidationException("price", "Debe estar entre 0 y " + PRICE_MAX);
        }
        if (value.stripTrailingZeros().scale() > 2) {
            throw new DomainValidationException("price", "Como mucho dos decimales");
        }
        return value.setScale(2);
    }
}
