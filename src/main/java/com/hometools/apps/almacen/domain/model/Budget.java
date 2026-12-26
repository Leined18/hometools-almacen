package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Lo que un espacio quiere gastar al mes.
 *
 * @param shares porcentaje de cada lugar que tiene parte propia; lo que no se reparte es común
 */
public record Budget(UUID spaceId, BigDecimal amount, Map<UUID, Integer> shares) {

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
}
