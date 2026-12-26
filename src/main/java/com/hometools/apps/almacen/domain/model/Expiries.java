package com.hometools.apps.almacen.domain.model;

import java.time.LocalDate;
import java.util.Collections;
import java.util.Map;
import java.util.SortedMap;
import java.util.TreeMap;

/**
 * Cuánto de un objeto caduca cada día. Lo que no tiene fecha no aparece.
 *
 * @param byDate cantidad por fecha, primero la que antes caduca
 */
public record Expiries(SortedMap<LocalDate, Integer> byDate) {

    public static final Expiries NONE = new Expiries(new TreeMap<>());

    /** Con estos días o menos, «caduca pronto». */
    public static final int WARNING_DAYS = 7;

    public static final int MAX_DATES = 50;

    /** Evitan fechas mal escritas, como el año 26. */
    private static final int MIN_YEAR = 2000;

    private static final int MAX_YEAR = 2100;

    public Expiries {
        byDate.forEach((date, quantity) -> {
            if (date.getYear() < MIN_YEAR || date.getYear() > MAX_YEAR) {
                throw invalid("Indica una fecha válida");
            }
            checkQuantity(quantity);
        });
        if (byDate.size() > MAX_DATES) {
            throw invalid("Como máximo " + MAX_DATES + " fechas distintas");
        }
        byDate = Collections.unmodifiableSortedMap(new TreeMap<>(byDate));
    }

    public static Expiries of(Map<LocalDate, Integer> byDate) {
        return new Expiries(new TreeMap<>(byDate));
    }

    /** Hasta qué fecha hay que avisar hoy. Incluye lo ya caducado. */
    public static LocalDate warningLimit(LocalDate today) {
        return today.plusDays(WARNING_DAYS);
    }

    /** La fecha más próxima; {@code null} si nada caduca. */
    public LocalDate next() {
        return byDate.isEmpty() ? null : byDate.firstKey();
    }

    public long total() {
        return byDate.values().stream().mapToLong(Integer::longValue).sum();
    }

    public Expiries plus(LocalDate date, int quantity) {
        checkQuantity(quantity);
        TreeMap<LocalDate, Integer> added = new TreeMap<>(byDate);
        added.merge(date, quantity, Integer::sum);
        return new Expiries(added);
    }

    /** Gasta primero lo que antes caduca. Lo que sobre se gasta de lo que no tiene fecha. */
    public Expiries consume(long quantity) {
        TreeMap<LocalDate, Integer> remaining = new TreeMap<>(byDate);
        long pending = quantity;
        while (pending > 0 && !remaining.isEmpty()) {
            Map.Entry<LocalDate, Integer> first = remaining.pollFirstEntry();
            if (first.getValue() > pending) {
                remaining.put(first.getKey(), (int) (first.getValue() - pending));
            }
            pending -= first.getValue();
        }
        return new Expiries(remaining);
    }

    private static void checkQuantity(int quantity) {
        if (quantity <= 0) {
            throw invalid("La cantidad debe ser mayor que cero");
        }
    }

    private static DomainValidationException invalid(String message) {
        return new DomainValidationException("expiries", message);
    }
}
