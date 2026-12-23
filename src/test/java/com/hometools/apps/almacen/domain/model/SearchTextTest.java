package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SearchTextTest {

    @Test
    void keepsTheMeaningfulTermsOfAQuestion() {
        assertThat(SearchText.terms("¿Dónde están los tornillos del garaje?")).containsExactly("tornillo", "garaje");
    }

    @Test
    void filtersKeepEveryWord() {
        assertThat(SearchText.words("  Talla L ÁREA 2 ")).containsExactly("talla", "l", "area", "2");
        assertThat(SearchText.words("  ")).isEmpty();
    }
}
