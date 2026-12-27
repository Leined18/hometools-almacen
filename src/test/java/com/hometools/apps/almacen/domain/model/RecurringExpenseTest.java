package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class RecurringExpenseTest {

    @Test
    void theLastDayOfTheMonthComesBackAfterAShortOne() {
        RecurringExpense january = every(1, LocalDate.of(2027, 1, 31));

        RecurringExpense february = january.afterCharge();

        assertThat(february.nextOn()).isEqualTo("2027-02-28");
        assertThat(february.afterCharge().nextOn()).isEqualTo("2027-03-31");
    }

    @Test
    void changingThePriceKeepsTheChosenDay() {
        RecurringExpense february = every(1, LocalDate.of(2027, 1, 31)).afterCharge();

        RecurringExpense dearer = february.changed("Wifi", new BigDecimal("35"), null, 1, february.nextOn());
        RecurringExpense moved = february.changed("Wifi", new BigDecimal("35"), null, 1, LocalDate.of(2027, 2, 10));

        assertThat(dearer.afterCharge().nextOn()).isEqualTo("2027-03-31");
        assertThat(moved.afterCharge().nextOn()).isEqualTo("2027-03-10");
    }

    @Test
    void aYearlyOneCrossesTheYear() {
        assertThat(every(12, LocalDate.of(2028, 2, 29)).afterCharge().nextOn()).isEqualTo("2029-02-28");
        assertThat(every(2, LocalDate.of(2026, 12, 5)).afterCharge().nextOn()).isEqualTo("2027-02-05");
    }

    private static RecurringExpense every(int months, LocalDate nextOn) {
        return new RecurringExpense(
                UUID.randomUUID(),
                UUID.randomUUID(),
                "Wifi",
                new BigDecimal("30"),
                null,
                months,
                nextOn.getDayOfMonth(),
                nextOn,
                Instant.EPOCH);
    }
}
