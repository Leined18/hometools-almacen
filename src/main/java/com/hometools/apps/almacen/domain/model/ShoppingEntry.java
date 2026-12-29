package com.hometools.apps.almacen.domain.model;

import java.time.Instant;
import java.util.UUID;

/**
 * Algo pendiente de comprar.
 *
 * @param itemId    objeto del almacén que se repone; {@code null} si aún no existe
 * @param automatic lo añadió la app porque quedaba poco, y nadie lo ha cambiado
 */
public record ShoppingEntry(
        UUID id,
        UUID spaceId,
        UUID itemId,
        ShoppingDetails details,
        boolean automatic,
        Instant createdAt,
        long version) {

    public static final int MAX_PER_SPACE = 500;

    public static ShoppingEntry create(
            UUID spaceId, UUID itemId, ShoppingDetails details, boolean automatic, Instant now) {
        return new ShoppingEntry(UUID.randomUUID(), spaceId, itemId, details, automatic, now, 0);
    }

    public ShoppingEntry edited(UUID newItemId, ShoppingDetails newDetails) {
        return new ShoppingEntry(id, spaceId, newItemId, newDetails, false, createdAt, version);
    }

    /** El espacio pasa a ser de otra clase, y sus listas también. */
    public ShoppingEntry listedFor(SpaceKind kind) {
        return new ShoppingEntry(id, spaceId, itemId, details.listedFor(kind), automatic, createdAt, version);
    }

    /** Sigue siendo cosa de la app si la añadió ella. */
    public ShoppingEntry withoutLabel(String label) {
        return new ShoppingEntry(id, spaceId, itemId, details.withoutLabel(label), automatic, createdAt, version);
    }

    public boolean isNamed(String name) {
        return SearchText.fold(details.name()).equals(SearchText.fold(name).strip());
    }
}
