package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.BoughtLine;
import java.time.LocalDate;
import java.util.List;

/**
 * Lo que se apunta de una vez al escanear.
 *
 * @param merchant    dónde se compró; {@code null} si no se sabe
 * @param purchasedOn cuándo se compró; {@code null} para hoy
 * @param counted     {@code true}: cuenta en el presupuesto de ese mes, se suma a lo que hay y sale de la lista.
 *                    {@code false}: solo queda como referencia, sin tocar cantidades, lista ni presupuesto
 * @param code        huella del código del tique; {@code null} si no tiene o no se leyó
 */
public record BoughtReceipt(
        String merchant, List<BoughtLine> lines, LocalDate purchasedOn, boolean counted, String code) {}
