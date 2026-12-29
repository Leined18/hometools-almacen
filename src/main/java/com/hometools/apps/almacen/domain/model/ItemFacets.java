package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.util.List;

/**
 * Categorías en uso y lugares de un espacio: rellenan los filtros y las sugerencias del formulario.
 *
 * @param tags          las demás etiquetas en uso; una puede ser también categoría de otra cosa
 * @param stockValue    lo que vale lo que hay, al precio de cada objeto
 * @param unpricedCount cuántos objetos con existencias no cuentan en ese valor porque no tienen precio
 * @param shelves       cuántos objetos hay en cada lugar y categoría; los lugares vacíos no salen
 */
public record ItemFacets(
        List<String> categories,
        List<String> tags,
        List<String> locations,
        long lowCount,
        long expiringCount,
        BigDecimal stockValue,
        long unpricedCount,
        List<Shelf> shelves) {}
