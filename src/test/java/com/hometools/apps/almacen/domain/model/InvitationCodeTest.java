package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class InvitationCodeTest {

    @Test
    void readsTheCodeHoweverThePersonTypesIt() {
        InvitationCode code = InvitationCode.random();

        InvitationCode typed = new InvitationCode(" " + code.formatted().toLowerCase() + " ");

        assertThat(typed).isEqualTo(code);
        assertThat(typed.hash()).isEqualTo(code.hash()).hasSize(64).doesNotContain(code.value());
    }

    @Test
    void everyCodeIsDifferent() {
        assertThat(InvitationCode.random()).isNotEqualTo(InvitationCode.random());
    }

    @Test
    void rejectsIncompleteCodes() {
        assertThatThrownBy(() -> new InvitationCode("ABC")).isInstanceOf(DomainValidationException.class);
        assertThatThrownBy(() -> new InvitationCode(null)).isInstanceOf(DomainValidationException.class);
    }
}
