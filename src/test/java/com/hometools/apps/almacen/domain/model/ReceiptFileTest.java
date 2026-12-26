package com.hometools.apps.almacen.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class ReceiptFileTest {

    @ParameterizedTest
    @CsvSource({
        "'\u00FF\u00D8\u00FF\u00E0', image/jpeg, jpg",
        "'RIFF1234WEBPVP8 ', image/webp, webp",
        "'%PDF-1.7', application/pdf, pdf"
    })
    void knowsTheTypeByItsContent(String start, String type, String extension) {
        ReceiptFile file = ReceiptFile.of(bytes(start));

        assertThat(file.contentType()).isEqualTo(type);
        assertThat(file.extension()).isEqualTo(extension);
    }

    @Test
    void acceptsPng() {
        assertThat(ReceiptFile.of(bytes("\u0089PNG\r\n\u001A\n...")).extension())
                .isEqualTo("png");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "<html>", "GIF89a", "RIFF1234WAVE", "%PDF"})
    void rejectsAnythingElse(String start) {
        assertThatThrownBy(() -> ReceiptFile.of(bytes(start))).isInstanceOf(DomainValidationException.class);
    }

    @Test
    void rejectsLargeFiles() {
        byte[] large = Arrays.copyOf(bytes("%PDF-1.7"), ReceiptFile.MAX_BYTES + 1);

        assertThatThrownBy(() -> ReceiptFile.of(large)).hasMessageContaining("5 MB");
    }

    private static byte[] bytes(String text) {
        return text.getBytes(StandardCharsets.ISO_8859_1);
    }
}
