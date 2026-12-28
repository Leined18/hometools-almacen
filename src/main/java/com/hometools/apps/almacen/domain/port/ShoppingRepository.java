package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: lo pendiente de comprar. */
public interface ShoppingRepository {

    /** De lo más antiguo a lo más nuevo. */
    List<ShoppingEntry> findBySpace(UUID spaceId);

    Optional<ShoppingEntry> findById(UUID id);

    /** Como {@link #findById}, pero nadie más puede cambiarlo hasta que acabe la transacción. */
    Optional<ShoppingEntry> findByIdForUpdate(UUID id);

    /** @throws com.hometools.apps.almacen.application.StaleVersionException si alguien lo cambió antes */
    ShoppingEntry save(ShoppingEntry entry);

    void delete(UUID id);

    /** Quita lo que añadió la app para reponer ese objeto. */
    void deleteAutomatic(UUID itemId);

    /** @param newLocation {@code null} para dejarlo sin lugar */
    void movePlace(UUID spaceId, String location, String newLocation);

    /** Deja sin categoría lo que tenga esa, sin distinguir mayúsculas. */
    void clearCategory(UUID spaceId, String category);
}
