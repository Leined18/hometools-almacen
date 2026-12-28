package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.BoughtLine;
import java.time.LocalDate;
import java.util.List;

/**
 * Lo que se apunta de una vez al escanear.
 *
 * @param merchant    dónde se compró; {@code null} si no se sabe
 * @param purchasedOn cuándo se compró; {@code null} para hoy
 * @param counted     {@code true}: cuenta en el presupuesto de ese mes. {@code false}: queda como referencia
 * @param stocked     {@code true}: se suma a lo que hay y sale de la lista. Con {@code counted} falso es lo que ya se
 *                    tenía: entra en el almacén sin tocar el presupuesto
 * @param code        huella del código del tique; {@code null} si no tiene o no se leyó
 */
public record BoughtReceipt(
        String merchant,
        List<BoughtLine> lines,
        LocalDate purchasedOn,
        boolean counted,
        boolean stocked,
        String code) {}
