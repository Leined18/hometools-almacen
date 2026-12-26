package com.hometools.apps.almacen.domain.model;

import java.util.List;

/** Categorías en uso y lugares de un espacio: rellenan los filtros y las sugerencias del formulario. */
public record ItemFacets(List<String> categories, List<String> locations, long lowCount, long expiringCount) {}
