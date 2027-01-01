package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.ItemPhoto;
import com.hometools.apps.almacen.domain.model.PlacePhoto;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: fotos de los objetos y de los lugares. */
public interface PhotoRepository {

    void add(ItemPhoto photo);

    Optional<ItemPhoto> findById(UUID id);

    void add(PlacePhoto photo);

    Optional<PlacePhoto> findOfPlace(UUID id);

    void deletePlacePhoto(UUID id);

    /** Lo que ocupan todas las del espacio, en bytes. */
    long usedBytes(UUID spaceId);

    void deleteOf(UUID itemId);
}
