package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class MeasureUnitTest {

    @Test
    void pricesGoByUnitKiloOrLitre() {
        assertThat(MeasureUnit.UNIT.cost(new BigDecimal("1.10"), 3)).isEqualByComparingTo("3.30");
        assertThat(MeasureUnit.GRAM.cost(new BigDecimal("8.50"), 250)).isEqualByComparingTo("2.13");
        assertThat(MeasureUnit.MILLILITER.cost(null, 250)).isNull();
        assertThat(MeasureUnit.GRAM.priceFrom(new BigDecimal("2.00"), 250)).isEqualByComparingTo("8.00");
        assertThat(MeasureUnit.UNIT.priceFrom(new BigDecimal("1.00"), 3)).isEqualByComparingTo("0.33");
    }

    @Test
    void readsNaturally() {
        assertThat(MeasureUnit.UNIT.format(1)).isEqualTo("1 ud.");
        assertThat(MeasureUnit.UNIT.format(1000)).isEqualTo("1000 uds.");
        assertThat(MeasureUnit.GRAM.format(200)).isEqualTo("200 g");
        assertThat(MeasureUnit.GRAM.format(1500)).isEqualTo("1,5 kg");
        assertThat(MeasureUnit.MILLILITER.format(2000)).isEqualTo("2 l");
    }
}
