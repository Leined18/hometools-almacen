package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.MerchantTotal;
import com.hometools.apps.almacen.domain.model.Page;
import com.hometools.apps.almacen.domain.model.Purchase;
import com.hometools.apps.almacen.domain.model.Spending;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: histórico de lo comprado. */
public interface PurchaseRepository {

    void save(Purchase purchase);

    Optional<Purchase> findById(UUID id);

    /**
     * Primero lo más reciente.
     *
     * @param cleared lo que se apartó de la vista, o lo demás
     */
    Page<Purchase> findBySpace(UUID spaceId, boolean cleared, int page, int size);

    Optional<Purchase> findLast(UUID itemId);

    /** Lo que ya se apuntó de ese tique. */
    List<Purchase> findByReceiptCode(UUID spaceId, String receiptCode);

    /**
     * Sin las que son solo una referencia.
     *
     * @param to no incluido
     */
    List<Spending> spentByPlace(UUID spaceId, Instant from, Instant to);

    /**
     * Todos los comercios donde se compró algo, también si solo es una referencia.
     *
     * @param to no incluido
     */
    List<MerchantTotal> spentByMerchant(UUID spaceId, Instant from, Instant to);

    void markCleared(UUID id, boolean cleared);

    void markAllCleared(UUID spaceId, boolean cleared);

    void movePlace(UUID spaceId, String location, String newLocation);
}
