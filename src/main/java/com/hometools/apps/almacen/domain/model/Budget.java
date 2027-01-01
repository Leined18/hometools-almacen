package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Lo que un espacio quiere gastar en un mes.
 *
 * @param shares    porcentaje de cada lugar que tiene parte propia; lo que no se reparte es común
 * @param confirmed falso si es el del mes anterior, repetido, y aún nadie ha dicho con cuánto se cuenta en este
 */
public record Budget(UUID spaceId, YearMonth month, BigDecimal amount, Map<UUID, Integer> shares, boolean confirmed) {

    public Budget {
        amount = Money.positive("amount", amount);
        if (shares.values().stream().anyMatch(share -> share < 0 || share > 100)) {
            throw new DomainValidationException("shares", "Cada porcentaje debe estar entre 0 y 100");
        }
        if (shares.values().stream().mapToInt(Integer::intValue).sum() > 100) {
            throw new DomainValidationException("shares", "Los porcentajes suman más de 100");
        }
        shares = shares.entrySet().stream()
                .filter(share -> share.getValue() > 0)
                .collect(Collectors.toUnmodifiableMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    /** El mismo para otro mes, a la espera de que alguien lo confirme. */
    public Budget repeatedIn(YearMonth other) {
        return new Budget(spaceId, other, amount, shares, false);
    }
}
