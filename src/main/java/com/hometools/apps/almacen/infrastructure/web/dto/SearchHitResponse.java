package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.ItemMatch;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Un resultado del buscador universal, con el formato común a todas las apps (ADR-006 de VitaTools). */
public record SearchHitResponse(
        @Schema(example = "almacen") String module,
        @Schema(example = "objeto") String kind,
        @Schema(example = "Taladro") String title,

        @Schema(description = "Dónde está y cuánto hay", example = "Garaje, estantería 2 · 1 ud. · Mi casa")
        String summary,

        @Schema(description = "Palabras de la consulta que coincidieron")
        List<String> matched,

        @Schema(description = "Relevancia de 0 a 1") double score,

        @Schema(description = "Enlace relativo a la ruta de la app", example = "#objeto/3f2a9c1e-5b7d-4e8a")
        String link,

        @Schema(description = "Solo para contenido con fuente; aquí siempre vacío")
        String source) {

    public static SearchHitResponse from(ItemMatch match) {
        ItemDetails d = match.item().details();
        String summary = Stream.of(
                        d.location(),
                        d.quantity() + (d.quantity() == 1 ? " ud." : " uds."),
                        match.space().name())
                .filter(Objects::nonNull)
                .collect(Collectors.joining(" · "));
        return new SearchHitResponse(
                "almacen",
                "objeto",
                d.name(),
                summary,
                match.matched(),
                match.score(),
                "#objeto/" + match.item().id(),
                null);
    }
}
