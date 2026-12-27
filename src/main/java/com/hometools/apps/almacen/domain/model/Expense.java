package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Un gasto que no viene de la lista de compras, como una reparación.
 *
 * @param location lugar al que se carga; {@code null} para que sea común
 * @param kind {@code null} es {@link ExpenseKind#OTHER}
 * @param receiptId su tique o factura; {@code null} si no tiene
 */
public record Expense(
        UUID id,
        UUID spaceId,
        String concept,
        BigDecimal amount,
        String location,
        LocalDate spentOn,
        ExpenseKind kind,
        Instant createdAt,
        UUID receiptId) {

    public static final int CONCEPT_MAX = 120;

    /** Evita fechas mal escritas, como el año 26. */
    private static final LocalDate EARLIEST = LocalDate.of(2000, 1, 1);

    public Expense {
        concept = Text.required("concept", concept, CONCEPT_MAX);
        amount = Money.positive("amount", amount);
        location = Text.checkLength("location", Text.normalize(location), ItemDetails.LOCATION_MAX);
        kind = kind == null ? ExpenseKind.OTHER : kind;
        if (spentOn == null || spentOn.isBefore(EARLIEST)) {
            throw new DomainValidationException("spentOn", "Indica una fecha válida");
        }
    }

    public Expense withReceipt(UUID newReceiptId) {
        return new Expense(id, spaceId, concept, amount, location, spentOn, kind, createdAt, newReceiptId);
    }
}
