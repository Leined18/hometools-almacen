package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CustomFieldTest {

    @ParameterizedTest
    @CsvSource({"TEXT, ' SN-1 ', SN-1", "NUMBER, '12,50', 12.50", "NUMBER, 1e3, 1000", "DATE, 2028-02-29, 2028-02-29"})
    void normalizesByType(FieldType type, String value, String expected) {
        assertThat(field(type).normalize(value)).isEqualTo(expected);
    }

    @ParameterizedTest
    @CsvSource({"NUMBER, doce", "NUMBER, 1e999999", "DATE, 2027-02-29", "DATE, ayer"})
    void rejectsValuesOfAnotherType(FieldType type, String value) {
        CustomField field = field(type);

        assertThatThrownBy(() -> field.normalize(value))
                .isInstanceOfSatisfying(
                        DomainValidationException.class,
                        e -> assertThat(e.field()).isEqualTo("customValues." + field.id()));
    }

    @Test
    void blankMeansNoValue() {
        assertThat(field(FieldType.DATE).normalize("  ")).isNull();
    }

    private static CustomField field(FieldType type) {
        return new CustomField(UUID.randomUUID(), UUID.randomUUID(), "Campo", type);
    }
}
