package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.PlacePhoto;
import com.hometools.apps.almacen.domain.model.ReceiptFile;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "place_photo")
class PlacePhotoJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false)
    UUID spaceId;

    @Column(name = "place_id", nullable = false)
    UUID placeId;

    @Column(name = "content_type", nullable = false, length = 40)
    String contentType;

    /** Aparte del contenido, para sumar lo ocupado sin leerlo. */
    @Column(name = "size_bytes", nullable = false)
    int size;

    @Column(nullable = false)
    byte[] content;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    protected PlacePhotoJpaEntity() {}

    PlacePhotoJpaEntity(PlacePhoto photo) {
        this.id = photo.id();
        this.spaceId = photo.spaceId();
        this.placeId = photo.placeId();
        this.contentType = photo.file().contentType();
        this.size = photo.file().bytes().length;
        this.content = photo.file().bytes();
        this.createdAt = photo.createdAt();
    }

    PlacePhoto toDomain() {
        return new PlacePhoto(id, spaceId, placeId, new ReceiptFile(contentType, content), createdAt);
    }
}
