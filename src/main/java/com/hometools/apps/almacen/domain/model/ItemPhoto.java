package com.hometools.apps.almacen.domain.model;

import java.util.UUID;

/** Foto pequeña de un objeto: basta para reconocerlo de un vistazo. */
public record ItemPhoto(UUID id, UUID spaceId, UUID itemId, ReceiptFile file) {

    /** De sobra para una foto de 480 puntos. La app la reduce antes de enviarla. */
    public static final int MAX_BYTES = 300 * 1024;

    public ItemPhoto {
        checkSmall(file);
    }

    static void checkSmall(ReceiptFile file) {
        if (!file.contentType().startsWith("image/")) {
            throw new DomainValidationException("file", "Debe ser una foto (JPEG, PNG o WebP)");
        }
        if (file.bytes().length > MAX_BYTES) {
            throw new DomainValidationException("file", "La foto no puede pasar de 300 KB");
        }
    }
}
