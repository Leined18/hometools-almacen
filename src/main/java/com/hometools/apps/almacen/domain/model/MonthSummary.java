package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Las cuentas de un espacio en un mes.
 *
 * @param balance        presupuesto, gasto y previsión de todo el espacio
 * @param saved          lo ahorrado en los meses anteriores, aparte del presupuesto de este
 * @param confirmed      falso si el mes acaba de empezar y aún no se ha dicho con cuánto se cuenta
 * @param unpricedBought compras sin importe: el gasto real es mayor
 * @param unpricedListed cosas de la lista sin precio: la previsión se queda corta
 * @param average        gasto mensual medio de los últimos meses completos; {@code null} si aún no hay
 * @param shares         cuentas de cada lugar con parte propia y, al final, lo común. Vacía si no hay reparto
 * @param places         gasto de cada lugar, de más a menos
 */
public record MonthSummary(
        YearMonth month,
        Balance balance,
        BigDecimal saved,
        boolean confirmed,
        long unpricedBought,
        long unpricedListed,
        BigDecimal average,
        List<Share> shares,
        List<PlaceTotal> places) {

    /**
     * @param budget    {@code null} si no hay presupuesto
     * @param spent     todo lo gastado, también los fijos ya cobrados
     * @param fixedPaid gastos fijos ya cobrados este mes
     * @param upcoming  gastos fijos que aún se cobrarán este mes
     */
    public record Balance(
            BigDecimal budget, BigDecimal spent, BigDecimal fixedPaid, BigDecimal upcoming, BigDecimal listed) {

        /** Los gastos fijos del mes, cobrados o no. */
        public BigDecimal fixed() {
            return fixedPaid.add(upcoming);
        }

        /** Con lo que se cuenta para la comida y los productos: el presupuesto sin los fijos. */
        public BigDecimal spendable() {
            return budget == null ? null : budget.subtract(fixed());
        }

        /** Lo que queda de eso, negativo si se ha gastado de más; {@code null} sin presupuesto. */
        public BigDecimal available() {
            return budget == null ? null : budget.subtract(spent).subtract(upcoming);
        }

        /** Lo que quedaría al comprar toda la lista. */
        public BigDecimal afterList() {
            return budget == null ? null : available().subtract(listed);
        }
    }

    /**
     * @param place {@code null} para lo común
     * @param saved lo que ahorró en los meses anteriores
     */
    public record Share(Place place, int percentage, Balance balance, BigDecimal saved) {

        /** Con lo que cuenta de verdad: lo que le queda este mes y lo ahorrado. */
        public BigDecimal disposable() {
            return balance.available().add(saved);
        }
    }

    /** @param location {@code null} si no se apuntó ninguno */
    public record PlaceTotal(String location, BigDecimal total) {}

    /**
     * @param budget {@code null} si no hay, o si entonces no lo había
     * @param upcoming gastos recurrentes que aún se cobrarán este mes
     * @param list   lo pendiente de comprar este mes
     */
    public static MonthSummary of(
            YearMonth month,
            Budget budget,
            List<Place> places,
            List<Spending> spending,
            List<RecurringExpense> upcoming,
            List<ShoppingDetails> list,
            BigDecimal average,
            Savings savings) {
        Map<String, BigDecimal> spent = new HashMap<>();
        spending.forEach(s -> spent.merge(s.location(), s.total(), BigDecimal::add));
        Map<String, BigDecimal> fixed = new HashMap<>();
        spending.forEach(s -> fixed.merge(s.location(), s.fixed(), BigDecimal::add));
        Map<String, BigDecimal> pending = new HashMap<>();
        upcoming.forEach(expense -> pending.merge(expense.location(), expense.amount(), BigDecimal::add));
        Map<String, BigDecimal> listed = new HashMap<>();
        list.stream()
                .filter(entry -> entry.estimate() != null)
                .forEach(entry -> listed.merge(entry.location(), entry.estimate(), BigDecimal::add));
        BigDecimal amount = budget == null ? null : budget.amount();
        List<Share> shares =
                budget == null ? List.of() : shares(budget, places, spent, fixed, pending, listed, savings);
        return new MonthSummary(
                month,
                new Balance(
                        amount, sum(spent.values()), sum(fixed.values()), sum(pending.values()), sum(listed.values())),
                savings.total(),
                budget == null || budget.confirmed(),
                spending.stream().mapToLong(Spending::unpriced).sum(),
                list.stream().filter(entry -> entry.estimate() == null).count(),
                average,
                budget == null || budget.shares().isEmpty() ? List.of() : shares,
                spent.entrySet().stream()
                        .filter(total -> total.getValue().signum() > 0)
                        .map(total -> new PlaceTotal(total.getKey(), total.getValue()))
                        .sorted(Comparator.comparing(PlaceTotal::total).reversed())
                        .toList());
    }

    /** Las cuentas de un mes que ya acabó. Lo común sale siempre, aunque no haya reparto. */
    static List<Share> closed(Budget budget, List<Place> places, List<Spending> spending) {
        Map<String, BigDecimal> spent = new HashMap<>();
        spending.forEach(s -> spent.merge(s.location(), s.total(), BigDecimal::add));
        return shares(budget, places, spent, Map.of(), Map.of(), Map.of(), Savings.NONE);
    }

    /**
     * Media de los meses completos anteriores.
     *
     * @param totals del más antiguo al más reciente. Los primeros sin gasto no cuentan: aún no se usaba la app
     */
    public static BigDecimal averageOf(List<BigDecimal> totals) {
        List<BigDecimal> used =
                totals.stream().dropWhile(total -> total.signum() == 0).toList();
        return used.isEmpty() ? null : sum(used).divide(BigDecimal.valueOf(used.size()), 2, RoundingMode.HALF_UP);
    }

    private static List<Share> shares(
            Budget budget,
            List<Place> places,
            Map<String, BigDecimal> spent,
            Map<String, BigDecimal> fixed,
            Map<String, BigDecimal> pending,
            Map<String, BigDecimal> listed,
            Savings savings) {
        List<Share> shares = new ArrayList<>();
        Set<String> own = new HashSet<>();
        BigDecimal left = budget.amount();
        int percentageLeft = 100;
        for (Place place : places) {
            Integer percentage = budget.shares().get(place.id());
            if (percentage == null) {
                continue;
            }
            // Hacia abajo: los céntimos que no se pueden repartir quedan en lo común.
            BigDecimal amount = budget.amount()
                    .multiply(BigDecimal.valueOf(percentage))
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.DOWN);
            shares.add(new Share(
                    place,
                    percentage,
                    new Balance(
                            amount,
                            spent.getOrDefault(place.name(), BigDecimal.ZERO),
                            fixed.getOrDefault(place.name(), BigDecimal.ZERO),
                            pending.getOrDefault(place.name(), BigDecimal.ZERO),
                            listed.getOrDefault(place.name(), BigDecimal.ZERO)),
                    savings.of(place.id())));
            own.add(place.name());
            left = left.subtract(amount);
            percentageLeft -= percentage;
        }
        shares.add(new Share(
                null,
                percentageLeft,
                new Balance(left, except(own, spent), except(own, fixed), except(own, pending), except(own, listed)),
                savings.outside(budget)));
        return List.copyOf(shares);
    }

    private static BigDecimal except(Set<String> own, Map<String, BigDecimal> totals) {
        return sum(totals.entrySet().stream()
                .filter(total -> !own.contains(total.getKey()))
                .map(Map.Entry::getValue)
                .toList());
    }

    private static BigDecimal sum(Collection<BigDecimal> amounts) {
        return amounts.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
