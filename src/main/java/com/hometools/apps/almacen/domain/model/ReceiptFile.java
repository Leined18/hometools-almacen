package com.hometools.apps.almacen.domain.model;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Foto o PDF de un tique. El tipo sale de los primeros bytes del fichero, no de lo que diga el navegador: así nadie
 * puede guardar una página web y que se abra como si fuera de la app.
 */
public record ReceiptFile(String contentType, byte[] bytes) {

    public static final int MAX_BYTES = 5 * 1024 * 1024;

    public ReceiptFile {
        if (bytes == null || bytes.length == 0) {
            throw invalid("El archivo está vacío");
        }
        if (bytes.length > MAX_BYTES) {
            throw invalid("El archivo no puede pasar de 5 MB");
        }
    }

    public static ReceiptFile of(byte[] bytes) {
        String type = bytes == null ? null : detectType(bytes);
        if (type == null) {
            throw invalid("El archivo debe ser una foto (JPEG, PNG o WebP) o un PDF");
        }
        return new ReceiptFile(type, bytes);
    }

    /** Extensión con la que se descarga. */
    public String extension() {
        return switch (contentType) {
            case "image/jpeg" -> "jpg";
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> "pdf";
        };
    }

    private static String detectType(byte[] bytes) {
        if (contains(bytes, 0, "\u00FF\u00D8\u00FF")) {
            return "image/jpeg";
        }
        if (contains(bytes, 0, "\u0089PNG\r\n\u001A\n")) {
            return "image/png";
        }
        if (contains(bytes, 0, "RIFF") && contains(bytes, 8, "WEBP")) {
            return "image/webp";
        }
        return contains(bytes, 0, "%PDF-") ? "application/pdf" : null;
    }

    private static boolean contains(byte[] bytes, int from, String mark) {
        byte[] expected = mark.getBytes(StandardCharsets.ISO_8859_1);
        int to = from + expected.length;
        return bytes.length >= to && Arrays.equals(bytes, from, to, expected, 0, expected.length);
    }

    private static DomainValidationException invalid(String message) {
        return new DomainValidationException("file", message);
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof ReceiptFile that
                && contentType.equals(that.contentType)
                && Arrays.equals(bytes, that.bytes);
    }

    @Override
    public int hashCode() {
        return 31 * contentType.hashCode() + Arrays.hashCode(bytes);
    }

    @Override
    public String toString() {
        return "ReceiptFile[" + contentType + ", " + bytes.length + " bytes]";
    }
}
