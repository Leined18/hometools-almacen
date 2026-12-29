package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

/**
 * Datos editables de un objeto, ya normalizados y validados. Los textos vacíos se guardan como {@code null}.
 *
 * @param category     su etiqueta principal, la que agrupa
 * @param tags         las demás etiquetas
 * @param minQuantity  con esta cantidad o menos, «queda poco»; {@code null} para no avisar
 * @param unit         en qué se mide la cantidad
 * @param price        precio en euros por unidad, kilo o litro, según {@code unit}
 * @param customValues valores de los campos propios del espacio, por id de campo
 * @param expiries     cuánto caduca cada día; nunca más de lo que hay
 */
public record ItemDetails(
        String name,
        String category,
        String location,
        String notes,
        int quantity,
        MeasureUnit unit,
        Integer minQuantity,
        BigDecimal price,
        Map<UUID, String> customValues,
        Expiries expiries,
        List<String> tags) {

    public static final int NAME_MAX = 120;
    public static final int CATEGORY_MAX = 80;
    public static final int LOCATION_MAX = 120;
    public static final int NOTES_MAX = 1000;
    public static final int QUANTITY_MAX = 1_000_000;

    public ItemDetails {
        name = Text.required("name", name, NAME_MAX);
        Labels labels = Labels.of(category, tags);
        category = labels.main();
        tags = labels.others();
        location = Text.checkLength("location", Text.normalize(location), LOCATION_MAX);
        notes = Text.checkLength("notes", Text.normalize(notes), NOTES_MAX);
        checkQuantity("quantity", quantity);
        if (minQuantity != null) {
            checkQuantity("minQuantity", minQuantity);
        }
        unit = unit == null ? MeasureUnit.UNIT : unit;
        price = Money.check("price", price);
        customValues = Map.copyOf(customValues);
        expiries = expiries == null ? Expiries.NONE : expiries;
        if (expiries.total() > quantity) {
            throw new DomainValidationException("expiries", "Las fechas suman más de lo que hay");
        }
    }

    /** Sin fechas de caducidad ni más etiquetas. */
    public ItemDetails(
            String name,
            String category,
            String location,
            String notes,
            int quantity,
            MeasureUnit unit,
            Integer minQuantity,
            BigDecimal price,
            Map<UUID, String> customValues) {
        this(
                name,
                category,
                location,
                notes,
                quantity,
                unit,
                minQuantity,
                price,
                customValues,
                Expiries.NONE,
                List.of());
    }

    public boolean isLow() {
        return minQuantity != null && quantity <= minQuantity;
    }

    /** Al gastar, se va primero lo que antes caduca. */
    public ItemDetails withQuantity(int newQuantity) {
        return new ItemDetails(
                name,
                category,
                location,
                notes,
                newQuantity,
                unit,
                minQuantity,
                price,
                customValues,
                expiries.consume((long) quantity - newQuantity),
                tags);
    }

    public ItemDetails withLocation(String newLocation) {
        return new ItemDetails(
                name, category, newLocation, notes, quantity, unit, minQuantity, price, customValues, expiries, tags);
    }

    /** Si era la principal y hay más, pasa a serlo la siguiente. */
    public ItemDetails withoutLabel(String label) {
        return new ItemDetails(
                name,
                Labels.isSame(category, label) ? null : category,
                location,
                notes,
                quantity,
                unit,
                minQuantity,
                price,
                customValues,
                expiries,
                Labels.without(tags, label));
    }

    /** Con otra categoría o en otro lugar; {@code null} deja lo que había. */
    public ItemDetails classified(String newCategory, String newLocation) {
        return new ItemDetails(
                name,
                newCategory == null ? category : newCategory,
                newLocation == null ? location : newLocation,
                notes,
                quantity,
                unit,
                minQuantity,
                price,
                customValues,
                expiries,
                tags);
    }

    public ItemDetails withCustomValues(Map<UUID, String> values) {
        return new ItemDetails(
                name, category, location, notes, quantity, unit, minQuantity, price, values, expiries, tags);
    }

    public ItemDetails withoutField(UUID fieldId) {
        Map<UUID, String> remaining = new TreeMap<>(customValues);
        remaining.remove(fieldId);
        return withCustomValues(remaining);
    }

    /**
     * Guarda lo que se acaba de comprar.
     *
     * @param total       lo pagado, del que sale el precio nuevo; {@code null} o cero para dejar el que había
     * @param newLocation dónde se guarda; {@code null} para dejarlo donde estaba
     * @param expiresOn   cuándo caduca lo comprado; {@code null} si no se sabe
     */
    public ItemDetails restocked(int bought, BigDecimal total, String newLocation, LocalDate expiresOn) {
        int stocked = Math.min(quantity + bought, QUANTITY_MAX);
        Expiries dated = expiresOn == null ? expiries : expiries.plus(expiresOn, bought);
        return new ItemDetails(
                name,
                category,
                newLocation == null ? location : newLocation,
                notes,
                stocked,
                unit,
                minQuantity,
                priceAfter(bought, total),
                customValues,
                dated.consume(dated.total() - stocked),
                tags);
    }

    /** Toma el precio de una compra antigua si no había ninguno: uno más reciente vale más. */
    public ItemDetails pricedIfUnknown(int bought, BigDecimal total) {
        return price != null
                ? this
                : new ItemDetails(
                        name,
                        category,
                        location,
                        notes,
                        quantity,
                        unit,
                        minQuantity,
                        priceAfter(bought, total),
                        customValues,
                        expiries,
                        tags);
    }

    /** El precio que sale de lo pagado, o el que había si no se sabe. */
    private BigDecimal priceAfter(int bought, BigDecimal total) {
        if (total == null || total.signum() == 0) {
            return price;
        }
        BigDecimal paid = unit.priceFrom(total, bought);
        return paid.compareTo(Money.MAX) > 0 ? price : paid;
    }

    private static void checkQuantity(String field, int value) {
        if (value < 0) {
            throw new DomainValidationException(field, "No puede ser menor que cero");
        }
        if (value > QUANTITY_MAX) {
            throw new DomainValidationException(field, "Como máximo " + QUANTITY_MAX);
        }
    }
}
