package com.hometools.apps.almacen.domain.model;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * Señala a una persona de VitaTools sin decir su identificador de Auth0. La da Administración ({@code /api/v1/people}) y
 * aquí se calcula igual para quien entra: así se sabe si una invitación es para él (ADR-0009).
 */
public record PersonKey(String value) {

    private static final String PREFIX = "vitatools-person:";

    public PersonKey {
        if (value == null || !value.matches("[0-9a-f]{64}")) {
            throw new DomainValidationException("person", "Elige a una persona de la lista");
        }
    }

    public static PersonKey of(String userId) {
        try {
            byte[] digest =
                    MessageDigest.getInstance("SHA-256").digest((PREFIX + userId).getBytes(StandardCharsets.UTF_8));
            return new PersonKey(HexFormat.of().formatHex(digest));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
