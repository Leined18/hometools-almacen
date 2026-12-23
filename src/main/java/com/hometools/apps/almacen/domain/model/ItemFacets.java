package com.hometools.apps.almacen.domain.model;

import java.util.List;

/** Valores ya usados en un espacio: rellenan los filtros y las sugerencias del formulario. */
public record ItemFacets(List<String> categories, List<String> locations, long lowCount) {}
