package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.Purchase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;

/** Al guardar solo se escribe lo que cambia: corregir el importe no pisa un tique puesto a la vez, ni al revés. */
@Entity
@DynamicUpdate
@Table(name = "purchase")
class PurchaseJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false)
    UUID spaceId;

    @Column(name = "item_id")
    UUID itemId;

    @Column(nullable = false, length = ItemDetails.NAME_MAX)
    String name;

    @Column(length = ItemDetails.CATEGORY_MAX)
    String category;

    @Column(length = ItemDetails.LOCATION_MAX)
    String location;

    @Column(nullable = false)
    int quantity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    MeasureUnit unit;

    @Column(precision = 9, scale = 2)
    BigDecimal total;

    @Column(name = "purchased_at", nullable = false)
    Instant purchasedAt;

    @Column(name = "receipt_id")
    UUID receiptId;

    @Column(nullable = false)
    boolean counted;

    @Column(nullable = false)
    boolean service;

    @Column(length = Purchase.MERCHANT_MAX)
    String merchant;

    @Column(name = "receipt_code", length = 64)
    String receiptCode;

    /** Apartada de la vista; solo lo cambian las consultas de {@link PurchaseJpaRepository}. */
    @Column(nullable = false, insertable = false, updatable = false)
    boolean cleared;

    protected PurchaseJpaEntity() {}

    PurchaseJpaEntity(Purchase purchase) {
        this.id = purchase.id();
        this.spaceId = purchase.spaceId();
        this.itemId = purchase.itemId();
        this.name = purchase.name();
        this.category = purchase.category();
        this.location = purchase.location();
        this.quantity = purchase.quantity();
        this.unit = purchase.unit();
        this.total = purchase.total();
        this.purchasedAt = purchase.purchasedAt();
        this.receiptId = purchase.receiptId();
        this.counted = purchase.counted();
        this.service = purchase.service();
        this.merchant = purchase.merchant();
        this.receiptCode = purchase.receiptCode();
    }

    Purchase toDomain() {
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
                receiptId,
                counted,
                service,
                merchant,
                receiptCode);
    }
}
