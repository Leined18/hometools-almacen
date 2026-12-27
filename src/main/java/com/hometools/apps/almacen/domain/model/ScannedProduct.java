package com.hometools.apps.almacen.domain.model;

/**
 * Lo que se sabe de un código de barras.
 *
 * @param name  cómo se llama; {@code null} si no se sabe
 * @param unit  en qué se mide
 * @param known ya se guardó antes en este almacén
 */
public record ScannedProduct(String name, MeasureUnit unit, boolean known) {}
