package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Receipt;
import com.hometools.apps.almacen.domain.model.ReceiptFile;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "receipt")
class ReceiptJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false)
    UUID spaceId;

    @Column(name = "content_type", nullable = false, length = 40)
    String contentType;

    /** Aparte del contenido, para sumar lo ocupado sin leerlo. */
    @Column(name = "size_bytes", nullable = false)
    int size;

    @Column(nullable = false)
    byte[] content;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    protected ReceiptJpaEntity() {}

    ReceiptJpaEntity(Receipt receipt) {
        this.id = receipt.id();
        this.spaceId = receipt.spaceId();
        this.contentType = receipt.file().contentType();
        this.size = receipt.file().bytes().length;
        this.content = receipt.file().bytes();
        this.createdAt = receipt.createdAt();
    }

    Receipt toDomain() {
        return new Receipt(id, spaceId, new ReceiptFile(contentType, content), createdAt);
    }
}
