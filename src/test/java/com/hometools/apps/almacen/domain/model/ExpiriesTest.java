package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ExpiriesTest {

    private static final LocalDate JANUARY = LocalDate.of(2027, 1, 15);
    private static final LocalDate FEBRUARY = LocalDate.of(2027, 2, 15);

    @Test
    void joinsTheSameDateAndKnowsTheFirst() {
        Expiries expiries = Expiries.NONE.plus(FEBRUARY, 2).plus(JANUARY, 1).plus(FEBRUARY, 3);

        assertThat(expiries.byDate()).containsExactly(Map.entry(JANUARY, 1), Map.entry(FEBRUARY, 5));
        assertThat(expiries.next()).isEqualTo(JANUARY);
        assertThat(Expiries.NONE.next()).isNull();
    }

    @Test
    void usesWhatExpiresFirstAndThenWhatHasNoDate() {
        ItemDetails milk = milk(6, Expiries.of(Map.of(JANUARY, 2, FEBRUARY, 3)));

        assertThat(milk.withQuantity(3).expiries().byDate()).containsExactly(Map.entry(FEBRUARY, 2));
        assertThat(milk.withQuantity(1).expiries()).isEqualTo(Expiries.NONE);
        assertThat(milk.withQuantity(9).expiries()).isEqualTo(milk.expiries());
    }

    @Test
    void buyingAddsItsDate() {
        ItemDetails milk = milk(1, Expiries.NONE).restocked(2, null, null, JANUARY);

        assertThat(milk.quantity()).isEqualTo(3);
        assertThat(milk.expiries().byDate()).containsExactly(Map.entry(JANUARY, 2));
        assertThat(milk.restocked(1, new BigDecimal("1"), null, null).expiries())
                .isEqualTo(milk.expiries());
    }

    @Test
    void aFullItemNeverHasMoreDatesThanUnits() {
        ItemDetails full = milk(ItemDetails.QUANTITY_MAX, Expiries.of(Map.of(JANUARY, ItemDetails.QUANTITY_MAX)));

        assertThat(full.restocked(5, null, null, FEBRUARY).expiries().total()).isEqualTo(ItemDetails.QUANTITY_MAX);
    }

    @Test
    void rejectsImpossibleDatesAndQuantities() {
        assertThatThrownBy(() -> milk(1, Expiries.of(Map.of(JANUARY, 2))))
                .isInstanceOf(DomainValidationException.class);
        assertThatThrownBy(() -> Expiries.NONE.plus(JANUARY, 3).plus(JANUARY, -1))
                .isInstanceOf(DomainValidationException.class);
        assertThatThrownBy(() -> Expiries.NONE.plus(LocalDate.of(27, 1, 15), 1))
                .isInstanceOf(DomainValidationException.class);
    }

    private static ItemDetails milk(int quantity, Expiries expiries) {
        return new ItemDetails("Leche", null, null, null, quantity, null, null, null, Map.of(), expiries, List.of());
    }
}
