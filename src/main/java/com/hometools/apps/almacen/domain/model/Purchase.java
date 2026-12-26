package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Una compra hecha, tal como fue. No cambia aunque después se edite el objeto; solo se puede corregir el importe.
 *
 * @param total lo pagado; {@code null} si no se apuntó
 */
public record Purchase(
        UUID id,
        UUID spaceId,
        UUID itemId,
        String name,
        String category,
        String location,
        int quantity,
        MeasureUnit unit,
        BigDecimal total,
        Instant purchasedAt) {

    public Purchase {
        ShoppingDetails.checkQuantity(quantity);
        total = Money.check("total", total);
    }

    /** Para corregir lo que se pagó. */
    public Purchase withTotal(BigDecimal newTotal) {
        return new Purchase(id, spaceId, itemId, name, category, location, quantity, unit, newTotal, purchasedAt);
    }

    /** Lo que se acaba de guardar en el almacén. */
    public static Purchase of(Item item, int quantity, BigDecimal total, Instant now) {
        ItemDetails d = item.details();
        return new Purchase(
                UUID.randomUUID(),
                item.spaceId(),
                item.id(),
                d.name(),
                d.category(),
                d.location(),
                quantity,
                d.unit(),
                total,
                now);
    }
}
