package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.MissingPhoto;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: qué objeto es cada código de barras en un espacio. */
public interface BarcodeRepository {

    Optional<Item> findItem(UUID spaceId, Barcode barcode);

    /** Un objeto puede tener varios códigos; un código, solo un objeto: el último. */
    void link(UUID spaceId, Barcode barcode, UUID itemId);

    /** Escaneados sin foto, por si ahora la tiene el catálogo. Primero, los menos intentados. */
    List<MissingPhoto> findMissingPhotos(int limit);

    /** El catálogo no contestó: se volverá a intentar unas pocas veces. */
    void photoTried(UUID spaceId, Barcode barcode);

    /** Con este código no hay que buscar más. */
    void photoSettled(UUID spaceId, Barcode barcode);

    /** La casa no quiere foto en este objeto: no se le busca con ningún código. */
    void photoDeclined(UUID itemId);
}
