package com.hometools.apps.almacen.domain.model;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Locale;

/**
 * Código de un solo uso para entrar en un espacio. Solo se guarda su huella: quien lea la base de datos no puede
 * usarlo. Con 10 símbolos de 30 posibles y una semana de vida no es viable adivinarlo.
 */
public record InvitationCode(String value) {

    public static final Duration VALIDITY = Duration.ofDays(7);

    private static final int LENGTH = 10;
    /** Sin caracteres que se confundan al dictarlos: 0/O, 1/I/L, U/V. */
    private static final String ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

    private static final SecureRandom RANDOM = new SecureRandom();

    /** Acepta el código como lo escriba la persona: minúsculas, espacios o guiones. */
    public InvitationCode {
        value = value == null ? "" : value.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        if (value.length() != LENGTH) {
            throw new DomainValidationException("code", "El código tiene " + LENGTH + " letras y números");
        }
    }

    public static InvitationCode random() {
        StringBuilder code = new StringBuilder(LENGTH);
        for (int i = 0; i < LENGTH; i++) {
            code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return new InvitationCode(code.toString());
    }

    public String hash() {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Para leerlo mejor: {@code ABCDE-FGHJK}. */
    public String formatted() {
        return value.substring(0, LENGTH / 2) + "-" + value.substring(LENGTH / 2);
    }
}
