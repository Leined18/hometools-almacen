package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Una compra hecha, tal como fue. No cambia aunque después se edite el objeto; solo se puede corregir el
 * importe y poner el tique.
 *
 * @param total lo pagado; {@code null} si no se apuntó
 * @param receiptId su tique; {@code null} si no tiene
 * @param counted   si cuenta en el presupuesto; si no, es solo una referencia de lo que se compró
 * @param service   es un servicio: no tiene objeto en el almacén
 * @param merchant  el comercio donde se compró; {@code null} si no se sabe
 * @param receiptCode huella SHA-256 del código del tique, para no apuntarlo dos veces; {@code null} si no se leyó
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
        Instant purchasedAt,
        UUID receiptId,
        boolean counted,
        boolean service,
        String merchant,
        String receiptCode) {

    private static final String FINGERPRINT = "[0-9a-f]{64}";
    public static final int MERCHANT_MAX = 120;

    public Purchase {
        merchant = Text.checkLength("merchant", Text.normalize(merchant), MERCHANT_MAX);
        ShoppingDetails.checkQuantity(quantity);
        total = Money.check("total", total);
        if (receiptCode != null && !receiptCode.matches(FINGERPRINT)) {
            throw new DomainValidationException("code", "La huella del código no es válida");
        }
    }

    /** Para corregir lo que se pagó. */
    public Purchase withTotal(BigDecimal newTotal) {
        return new Purchase(
                id,
                spaceId,
                itemId,
                name,
                category,
                location,
                quantity,
                unit,
                newTotal,
                purchasedAt,
                receiptId,
                counted,
                service,
                merchant,
                receiptCode);
    }

    public Purchase withReceipt(UUID newReceiptId) {
        return new Purchase(
                id,
                spaceId,
                itemId,
                name,
                category,
                location,
                quantity,
                unit,
                total,
                purchasedAt,
                newReceiptId,
                counted,
                service,
                merchant,
                receiptCode);
    }

    /** Una compra de ese objeto, que ya está en el almacén. */
    public static Purchase of(
            Item item,
            int quantity,
            BigDecimal total,
            Instant purchasedAt,
            boolean counted,
            String merchant,
            String receiptCode) {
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
                purchasedAt,
                null,
                counted,
                false,
                merchant,
                receiptCode);
    }

    public static Purchase ofService(
            UUID spaceId, BoughtLine line, Instant purchasedAt, boolean counted, String merchant, String receiptCode) {
        return new Purchase(
                UUID.randomUUID(),
                spaceId,
                null,
                line.name(),
                null,
                null,
                line.quantity(),
                line.unit(),
                line.total(),
                purchasedAt,
                null,
                counted,
                true,
                merchant,
                receiptCode);
    }
}
