package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Receipt;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: tiques y facturas. */
public interface ReceiptRepository {

    void add(Receipt receipt);

    Optional<Receipt> findById(UUID id);

    /** Lo que ocupan todos los del espacio, en bytes. */
    long usedBytes(UUID spaceId);

    /** Sus compras y gastos se quedan, sin tique. */
    void delete(UUID id);

    /** Lo borra si ya no es de ninguna compra ni gasto. */
    void deleteIfUnused(UUID id);
}
