package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Qué porcentaje del presupuesto conviene dar a cada lugar. Es una propuesta: decide la persona. */
public final class SuggestedShares {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private SuggestedShares() {}

    /**
     * @param amount presupuesto del mes; {@code null} para repartir según el gasto, sea cual sea
     * @param spent  gasto mensual de cada lugar, por su nombre y sin los gastos fijos. Manda sobre lo demás
     * @param stock  lo que valen las cosas de cada lugar: orienta en los que aún no tienen gasto, con lo que sobre
     */
    public static Map<UUID, Integer> of(
            BigDecimal amount, List<Place> places, Map<String, BigDecimal> spent, Map<String, BigDecimal> stock) {
        BigDecimal budget = amount == null ? null : Money.positive("amount", amount);
        Map<UUID, BigDecimal> known = new HashMap<>();
        Map<UUID, BigDecimal> guessed = new HashMap<>();
        for (Place place : places) {
            BigDecimal usual = spent.getOrDefault(place.name(), BigDecimal.ZERO);
            if (usual.signum() > 0) {
                known.put(place.id(), usual);
            } else {
                guessed.put(place.id(), stock.getOrDefault(place.name(), BigDecimal.ZERO));
            }
        }
        BigDecimal whole = budget != null ? budget : sum(known).add(sum(guessed));
        Map<UUID, Integer> shares = new HashMap<>(percentages(known, whole, 100));
        int left = 100 - shares.values().stream().mapToInt(Integer::intValue).sum();
        shares.putAll(percentages(guessed, whole, left));
        return shares;
    }

    /** Hacia abajo y sin pasar del límite: lo que no se reparte queda en lo común. */
    private static Map<UUID, Integer> percentages(Map<UUID, BigDecimal> amounts, BigDecimal whole, int limit) {
        Map<UUID, Integer> shares = new HashMap<>();
        BigDecimal total = sum(amounts);
        if (total.signum() == 0 || whole.signum() == 0) {
            return shares;
        }
        BigDecimal wanted = total.multiply(HUNDRED).divide(whole, 6, RoundingMode.HALF_UP);
        BigDecimal given = wanted.min(BigDecimal.valueOf(limit));
        amounts.forEach((place, amount) -> {
            int percentage =
                    amount.multiply(given).divide(total, 0, RoundingMode.DOWN).intValue();
            if (percentage > 0) {
                shares.put(place, percentage);
            }
        });
        return shares;
    }

    private static BigDecimal sum(Map<UUID, BigDecimal> amounts) {
        return amounts.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
