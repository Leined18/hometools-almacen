package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ItemDetailsTest {

    @Test
    void normalizesTextsAndPrice() {
        ItemDetails details =
                new ItemDetails("  Taladro ", " ", "Garaje ", null, 1, null, null, new BigDecimal("89.9"), Map.of());

        assertThat(details.name()).isEqualTo("Taladro");
        assertThat(details.category()).isNull();
        assertThat(details.location()).isEqualTo("Garaje");
        assertThat(details.price()).isEqualTo(new BigDecimal("89.90"));
    }

    @Test
    void isLowAtTheMinimumAndNeverWithoutOne() {
        assertThat(withStock(2, 2).isLow()).isTrue();
        assertThat(withStock(3, 2).isLow()).isFalse();
        assertThat(withStock(0, null).isLow()).isFalse();
    }

    @Test
    void rejectsInvalidValuesNamingTheField() {
        assertInvalid("name", () -> new ItemDetails(" ", null, null, null, 1, null, null, null, Map.of()));
        assertInvalid("quantity", () -> withStock(-1, null));
        assertInvalid("quantity", () -> withStock(ItemDetails.QUANTITY_MAX + 1, null));
        assertInvalid("minQuantity", () -> withStock(1, -1));
        assertInvalid("price", () -> withPrice("-1"));
        assertInvalid("price", () -> withPrice("1.999"));
        assertInvalid("price", () -> withPrice("10000000"));
    }

    @Test
    void searchTextHasEveryFieldWithoutAccents() {
        ItemDetails details = new ItemDetails(
                "Jamón", "Despensa", "Baúl", "Señal", 1, null, null, null, Map.of(UUID.randomUUID(), "Número Á1"));

        String text = Item.create(UUID.randomUUID(), 1, details, Instant.EPOCH).searchText();

        assertThat(text).startsWith("jamon").contains("despensa", "baul", "senal", "numero a1");
    }

    private static ItemDetails withStock(int quantity, Integer min) {
        return new ItemDetails("Pilas", null, null, null, quantity, null, min, null, Map.of());
    }

    private static ItemDetails withPrice(String price) {
        return new ItemDetails("Pilas", null, null, null, 1, null, null, new BigDecimal(price), Map.of());
    }

    private static void assertInvalid(String field, org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call)
                .isInstanceOfSatisfying(
                        DomainValidationException.class,
                        e -> assertThat(e.field()).isEqualTo(field));
    }
}
