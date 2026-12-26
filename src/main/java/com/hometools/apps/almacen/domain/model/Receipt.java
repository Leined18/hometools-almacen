package com.hometools.apps.almacen.domain.model;

import java.time.Instant;
import java.util.UUID;

/** Tique o factura de una o varias compras y gastos de un espacio. */
public record Receipt(UUID id, UUID spaceId, ReceiptFile file, Instant createdAt) {}
