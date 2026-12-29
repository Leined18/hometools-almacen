package com.hometools.apps.almacen.domain.model;

import java.time.Instant;
import java.util.UUID;

/**
 * Un objeto del almacén.
 *
 * @param number  número corto para las personas (etiquetas, avisos), único en su espacio y asignado por la app
 * @param photo   su foto; {@code null} si no tiene
 * @param version cambia en cada edición; evita que dos personas se pisen los cambios
 */
public record Item(
        UUID id,
        UUID spaceId,
        int number,
        ItemDetails details,
        PhotoRef photo,
        Instant createdAt,
        Instant updatedAt,
        long version) {

    public static Item create(UUID spaceId, int number, ItemDetails details, Instant now) {
        return new Item(UUID.randomUUID(), spaceId, number, details, null, now, now, 0);
    }

    public Item withDetails(ItemDetails newDetails, Instant now) {
        return new Item(id, spaceId, number, newDetails, photo, createdAt, now, version);
    }

    public Item withPhoto(PhotoRef newPhoto, Instant now) {
        return new Item(id, spaceId, number, details, newPhoto, createdAt, now, version);
    }

    /** Todo lo que se puede buscar, sin tildes ni mayúsculas. Empieza por el nombre: también sirve para ordenar. */
    public String searchText() {
        return SearchText.fold(String.join(
                " \n",
                details.name(),
                nullToEmpty(details.category()),
                String.join(" \n", details.tags()),
                nullToEmpty(details.location()),
                nullToEmpty(details.notes()),
                String.join(" \n", details.customValues().values())));
    }

    private static String nullToEmpty(String text) {
        return text == null ? "" : text;
    }
}
