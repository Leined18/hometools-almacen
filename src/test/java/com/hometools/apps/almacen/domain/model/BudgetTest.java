package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hometools.apps.almacen.domain.model.MonthSummary.Balance;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class BudgetTest {

    private static final UUID SPACE = UUID.randomUUID();
    private static final Place KITCHEN = new Place(UUID.randomUUID(), SPACE, "Cocina");
    private static final Place BATH = new Place(UUID.randomUUID(), SPACE, "Baño");
    private static final List<Place> PLACES = List.of(BATH, KITCHEN);

    @Test
    void sharesCannotExceedTheWhole() {
        assertThatThrownBy(() -> budget("400", Map.of(KITCHEN.id(), 60, BATH.id(), 41)))
                .isInstanceOf(DomainValidationException.class);
        assertThatThrownBy(() -> budget("400", Map.of(KITCHEN.id(), -1))).isInstanceOf(DomainValidationException.class);
        assertThatThrownBy(() -> budget("0", Map.of())).isInstanceOf(DomainValidationException.class);
        assertThat(budget("400", Map.of(KITCHEN.id(), 100, BATH.id(), 0)).shares())
                .containsOnlyKeys(KITCHEN.id());
    }

    /** El ejemplo del plan: 400 € con la cocina al 60 %, 150 € gastados y 70 € en su lista. */
    @Test
    void tellsWhatIsLeftInEachPlaceAndInCommon() {
        MonthSummary summary = summary(
                budget("400", Map.of(KITCHEN.id(), 60)),
                List.of(
                        spending("Cocina", "100", 1),
                        spending("Cocina", "50", 0),
                        spending("Baño", "30", 0),
                        spending(null, "10", 0)),
                List.of(entry("Cocina", "70"), entry("Baño", "5"), entry("Cocina", null)));

        assertThat(summary.shares()).hasSize(2);
        assertBalance(summary.shares().get(0).balance(), "240", "150", "90", "20");
        assertBalance(summary.shares().get(1).balance(), "160", "40", "120", "115");
        assertThat(summary.shares().get(1).percentage()).isEqualTo(40);
        assertBalance(summary.balance(), "400", "190", "210", "135");
        assertThat(summary.unpricedBought()).isEqualTo(1);
        assertThat(summary.unpricedListed()).isEqualTo(1);
        assertThat(summary.places())
                .extracting(MonthSummary.PlaceTotal::location)
                .containsExactly("Cocina", "Baño", null);
    }

    @Test
    void whatIsStillToBeChargedIsSetAside() {
        MonthSummary summary = MonthSummary.of(
                YearMonth.of(2026, 12),
                budget("400", Map.of(KITCHEN.id(), 50)),
                List.of(KITCHEN),
                List.of(spending(null, "20", 0)),
                List.of(recurring("Cocina", "15"), recurring(null, "30")),
                List.of(entry("Cocina", "5")),
                null,
                Savings.NONE);

        assertThat(summary.balance().upcoming()).isEqualByComparingTo("45");
        assertBalance(summary.balance(), "400", "20", "335", "330");
        assertBalance(summary.shares().get(0).balance(), "200", "0", "185", "180");
        assertBalance(summary.shares().get(1).balance(), "200", "20", "150", "150");
    }

    /** 400 € con 60 € de fijos, la mitad ya cobrados: hay 340 € para comida y productos, cobrados o no. */
    @Test
    void fixedExpensesComeOffTheBudgetFirst() {
        MonthSummary summary = MonthSummary.of(
                YearMonth.of(2026, 12),
                budget("400", Map.of(KITCHEN.id(), 50)),
                List.of(KITCHEN),
                List.of(new Spending("Cocina", new BigDecimal("50"), new BigDecimal("30"), 0), spending(null, "80", 0)),
                List.of(recurring(null, "30")),
                List.of(),
                null,
                Savings.NONE);

        assertThat(summary.balance().fixed()).isEqualByComparingTo("60");
        assertThat(summary.balance().spendable()).isEqualByComparingTo("340");
        assertBalance(summary.balance(), "400", "130", "240", "240");
        assertThat(summary.shares().get(0).balance().spendable()).isEqualByComparingTo("170");
        assertBalance(summary.shares().get(0).balance(), "200", "50", "150", "150");
        assertThat(summary.shares().get(1).balance().spendable()).isEqualByComparingTo("170");
        assertBalance(summary.shares().get(1).balance(), "200", "80", "90", "90");
    }

    @Test
    void sharesAlwaysAddUpToTheBudget() {
        MonthSummary summary = summary(budget("100.01", Map.of(KITCHEN.id(), 50, BATH.id(), 50)), List.of(), List.of());

        assertThat(summary.shares())
                .extracting(share -> share.balance().budget().toPlainString())
                .containsExactly("50.00", "50.00", "0.01");
    }

    @Test
    void withoutABudgetThereIsOnlySpending() {
        MonthSummary summary = summary(null, List.of(spending("Cocina", "12.50", 0)), List.of());

        assertThat(summary.balance().spent()).isEqualByComparingTo("12.50");
        assertThat(summary.balance().available()).isNull();
        assertThat(summary.balance().afterList()).isNull();
        assertThat(summary.shares()).isEmpty();
    }

    @Test
    void theAverageIgnoresTheMonthsBeforeTheFirstExpense() {
        assertThat(average("0", "0", "0")).isNull();
        assertThat(average("0", "100", "50")).isEqualByComparingTo("75");
        assertThat(average("100", "0", "0")).isEqualByComparingTo("33.33");
    }

    private static BigDecimal average(String... totals) {
        return MonthSummary.averageOf(
                List.of(totals).stream().map(BigDecimal::new).toList());
    }

    private static MonthSummary summary(Budget budget, List<Spending> spending, List<ShoppingDetails> list) {
        return MonthSummary.of(
                YearMonth.of(2026, 12), budget, List.of(BATH, KITCHEN), spending, List.of(), list, null, Savings.NONE);
    }

    /** La cocina ahorra 90 € el primer mes, gasta 40 € de más el segundo y sigue teniendo 50 €. */
    @Test
    void whatIsNotSpentIsKeptAndPaysForLaterExcesses() {
        Budget month = budget("400", Map.of(KITCHEN.id(), 60));
        Savings savings = Savings.NONE
                .after(month, PLACES, List.of(spending("Cocina", "150", 0), spending("Baño", "60", 0)))
                .after(month, PLACES, List.of(spending("Cocina", "280", 0), spending(null, "300", 0)));

        assertThat(savings.byPlace().get(KITCHEN.id())).isEqualByComparingTo("50");
        assertThat(savings.common()).isEqualByComparingTo("0");
        assertThat(savings.total()).isEqualByComparingTo("50");

        MonthSummary summary = MonthSummary.of(
                YearMonth.of(2026, 12),
                month.repeatedIn(YearMonth.of(2027, 1)),
                PLACES,
                List.of(spending("Cocina", "40", 0)),
                List.of(),
                List.of(),
                null,
                savings);
        assertThat(summary.confirmed()).isFalse();
        assertThat(summary.saved()).isEqualByComparingTo("50");
        assertThat(summary.shares().getFirst().disposable()).isEqualByComparingTo("250");

        // Sin parte propia, lo que tenía pasa a lo común. Un mes sin reparto lo ahorra todo ahí.
        assertThat(savings.outside(budget("400", Map.of(BATH.id(), 10)))).isEqualByComparingTo("50");
        assertThat(savings.after(budget("100", Map.of()), PLACES, List.of(spending("Cocina", "30", 0)))
                        .common())
                .isEqualByComparingTo("70");
    }

    @Test
    void suggestsWhatEachPlaceUsuallySpends() {
        Map<String, BigDecimal> spent = Map.of("Cocina", new BigDecimal("240"));
        Map<String, BigDecimal> stock = Map.of("Cocina", new BigDecimal("900"), "Baño", new BigDecimal("20"));

        assertThat(SuggestedShares.of(new BigDecimal("400"), PLACES, spent, stock))
                .containsOnly(Map.entry(KITCHEN.id(), 60), Map.entry(BATH.id(), 5));
        // Lo que cuesta un taladro no le quita su parte a la comida, y nunca se pasa del total.
        assertThat(SuggestedShares.of(new BigDecimal("400"), PLACES, spent, Map.of("Baño", new BigDecimal("5000"))))
                .containsOnly(Map.entry(KITCHEN.id(), 60), Map.entry(BATH.id(), 40));
        assertThat(SuggestedShares.of(new BigDecimal("100"), PLACES, spent, stock))
                .containsOnly(Map.entry(KITCHEN.id(), 100));
        assertThat(SuggestedShares.of(null, PLACES, Map.of(), Map.of())).isEmpty();
    }

    private static Budget budget(String amount, Map<UUID, Integer> shares) {
        return new Budget(SPACE, YearMonth.of(2026, 12), new BigDecimal(amount), shares, true);
    }

    private static Spending spending(String location, String total, long unpriced) {
        return new Spending(location, new BigDecimal(total), unpriced);
    }

    private static RecurringExpense recurring(String location, String amount) {
        LocalDate next = LocalDate.of(2026, 12, 30);
        return new RecurringExpense(
                UUID.randomUUID(), SPACE, "Wifi", new BigDecimal(amount), location, 1, 30, next, Instant.EPOCH);
    }

    private static ShoppingDetails entry(String location, String price) {
        BigDecimal amount = price == null ? null : new BigDecimal(price);
        return new ShoppingDetails("Algo", null, location, 1, null, amount, null, null, false, null, null, List.of());
    }

    private static void assertBalance(
            Balance balance, String budget, String spent, String available, String afterList) {
        assertThat(balance.budget()).isEqualByComparingTo(budget);
        assertThat(balance.spent()).isEqualByComparingTo(spent);
        assertThat(balance.available()).isEqualByComparingTo(available);
        assertThat(balance.afterList()).isEqualByComparingTo(afterList);
    }
}
