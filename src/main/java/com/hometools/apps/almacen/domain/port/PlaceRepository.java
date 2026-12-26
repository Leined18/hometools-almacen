package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Place;
import java.util.List;
import java.util.UUID;

/** Puerto de salida: lugares de cada espacio. */
public interface PlaceRepository {

    /** Por orden alfabético. */
    List<Place> findBySpace(UUID spaceId);

    /** Al cambiar el nombre, los objetos y lo pendiente de comprar pasan a llevar el nuevo. */
    void save(Place place);

    /** El lugar debe estar vacío. */
    void delete(UUID id);
}
