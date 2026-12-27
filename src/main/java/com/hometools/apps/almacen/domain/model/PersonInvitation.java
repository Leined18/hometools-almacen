package com.hometools.apps.almacen.domain.model;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/**
 * Invitación a una persona concreta, que decide si entra.
 *
 * @param name      cómo se llama, para que quien invita sepa a quién espera
 * @param invitedBy cómo se llama en el espacio quien invita
 */
public record PersonInvitation(
        UUID id, UUID spaceId, PersonKey person, String name, String invitedBy, Instant expiresAt) {

    /** Más que un código: nadie le avisa, la ve al abrir Almacén. */
    public static final Duration VALIDITY = Duration.ofDays(30);

    public PersonInvitation {
        name = Text.required("name", name, Member.NAME_MAX);
    }
}
