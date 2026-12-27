package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.ItemPhoto;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: fotos de los objetos. */
public interface PhotoRepository {

    void add(ItemPhoto photo);

    Optional<ItemPhoto> findById(UUID id);

    /** Lo que ocupan todas las del espacio, en bytes. */
    long usedBytes(UUID spaceId);

    void deleteOf(UUID itemId);
}
