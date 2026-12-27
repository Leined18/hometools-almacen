package com.hometools.apps.almacen.domain.model;

import java.util.UUID;

/**
 * La foto de un objeto, sin su contenido. Al cambiarla cambia también el {@code id}.
 *
 * @param fromCatalog viene del catálogo público, no la hizo nadie de la casa
 */
public record PhotoRef(UUID id, boolean fromCatalog) {}
