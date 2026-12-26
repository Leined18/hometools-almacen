package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Page;
import com.hometools.apps.almacen.domain.model.Purchase;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: histórico de lo comprado. */
public interface PurchaseRepository {

    void add(Purchase purchase);

    /** Primero lo más reciente. */
    Page<Purchase> findBySpace(UUID spaceId, int page, int size);

    Optional<Purchase> findLast(UUID itemId);
}
