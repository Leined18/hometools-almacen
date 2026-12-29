package com.hometools.apps.almacen.domain.model;

import com.hometools.apps.almacen.domain.model.MonthSummary.Share;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Lo que no se gastó en los meses que ya acabaron y se va guardando. Cada lugar tiene lo suyo; lo que no es de ninguno
 * es común. Un mes en que se gasta de más se paga con lo ahorrado, pero nunca deja una deuda.
 */
public record Savings(Map<UUID, BigDecimal> byPlace, BigDecimal common) {

    public static final Savings NONE = new Savings(Map.of(), BigDecimal.ZERO);

    public Savings {
        byPlace = Map.copyOf(byPlace);
    }

    /** Con lo que sobró, o faltó, en el mes siguiente. */
    public Savings after(Budget month, List<Place> places, List<Spending> spending) {
        Map<UUID, BigDecimal> kept = new HashMap<>(byPlace);
        BigDecimal shared = common;
        for (Share share : MonthSummary.closed(month, places, spending)) {
            BigDecimal left = share.balance().available();
            if (share.place() == null) {
                shared = shared.add(left).max(BigDecimal.ZERO);
            } else {
                kept.merge(
                        share.place().id(),
                        left.max(BigDecimal.ZERO),
                        (before, ignored) -> before.add(left).max(BigDecimal.ZERO));
            }
        }
        return new Savings(kept, shared);
    }

    BigDecimal of(UUID placeId) {
        return byPlace.getOrDefault(placeId, BigDecimal.ZERO);
    }

    /** Lo común y lo de los lugares que ya no tienen parte propia. */
    BigDecimal outside(Budget budget) {
        return byPlace.entrySet().stream()
                .filter(saved -> !budget.shares().containsKey(saved.getKey()))
                .map(Map.Entry::getValue)
                .reduce(common, BigDecimal::add);
    }

    BigDecimal total() {
        return byPlace.values().stream().reduce(common, BigDecimal::add);
    }
}
