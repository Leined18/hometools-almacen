package com.hometools.apps.almacen.domain.model;

import java.util.UUID;

/** Un objeto escaneado que aún no tiene foto, y el código con el que se puede buscar. */
public record MissingPhoto(UUID itemId, UUID spaceId, Barcode barcode) {}
