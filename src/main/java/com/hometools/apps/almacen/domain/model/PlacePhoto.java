package com.hometools.apps.almacen.domain.model;

import java.time.Instant;
import java.util.UUID;

/** Una de las fotos de un lugar. */
public record PlacePhoto(UUID id, UUID spaceId, UUID placeId, ReceiptFile file, Instant createdAt) {

    public PlacePhoto {
        ItemPhoto.checkSmall(file);
    }
}
