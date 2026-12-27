package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.ItemPhoto;
import com.hometools.apps.almacen.domain.model.ReceiptFile;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "item_photo")
class PhotoJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false)
    UUID spaceId;

    @Column(name = "item_id", nullable = false)
    UUID itemId;

    @Column(name = "content_type", nullable = false, length = 40)
    String contentType;

    /** Aparte del contenido, para sumar lo ocupado sin leerlo. */
    @Column(name = "size_bytes", nullable = false)
    int size;

    @Column(nullable = false)
    byte[] content;

    protected PhotoJpaEntity() {}

    PhotoJpaEntity(ItemPhoto photo) {
        this.id = photo.id();
        this.spaceId = photo.spaceId();
        this.itemId = photo.itemId();
        this.contentType = photo.file().contentType();
        this.size = photo.file().bytes().length;
        this.content = photo.file().bytes();
    }

    ItemPhoto toDomain() {
        return new ItemPhoto(id, spaceId, itemId, new ReceiptFile(contentType, content));
    }
}
