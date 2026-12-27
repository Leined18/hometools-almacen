package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class PersonKeyTest {

    /** Administración calcula lo mismo y tiene esta misma prueba: si cambia, las invitaciones dejan de llegar. */
    @Test
    void isTheOneAdministrationGives() {
        assertThat(PersonKey.of("auth0|zoe").value())
                .isEqualTo("cc9e0e77e58a3f52a53247db06bcb85f4b197e179620e6b4b8cf7e9d0df0b1be");
    }

    @Test
    void refusesAnythingElse() {
        assertThatThrownBy(() -> new PersonKey("auth0|zoe")).isInstanceOf(DomainValidationException.class);
        assertThatThrownBy(() -> new PersonKey(null)).isInstanceOf(DomainValidationException.class);
    }
}
