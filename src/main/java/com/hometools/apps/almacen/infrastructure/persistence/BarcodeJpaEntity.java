package com.hometools.apps.almacen.infrastructure.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "item_barcode")
class BarcodeJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false, updatable = false)
    UUID spaceId;

    @Column(nullable = false, updatable = false, length = 13)
    String code;

    @Column(name = "item_id", nullable = false)
    UUID itemId;

    protected BarcodeJpaEntity() {}

    BarcodeJpaEntity(UUID spaceId, String code) {
        this.id = UUID.randomUUID();
        this.spaceId = spaceId;
        this.code = code;
    }
}
