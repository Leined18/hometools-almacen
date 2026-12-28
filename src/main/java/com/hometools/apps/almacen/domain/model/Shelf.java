package com.hometools.apps.almacen.domain.model;

/**
 * Cuántos objetos de una categoría hay en un lugar.
 *
 * @param location {@code null}: sin colocar
 * @param category {@code null}: sin categoría
 */
public record Shelf(String location, String category, long items) {}
