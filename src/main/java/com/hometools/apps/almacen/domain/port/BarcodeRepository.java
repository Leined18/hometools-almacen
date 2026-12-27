package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.Item;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: qué objeto es cada código de barras en un espacio. */
public interface BarcodeRepository {

    Optional<Item> findItem(UUID spaceId, Barcode barcode);

    /** Un objeto puede tener varios códigos; un código, solo un objeto: el último. */
    void link(UUID spaceId, Barcode barcode, UUID itemId);
}
