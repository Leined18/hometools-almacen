package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.domain.model.CustomField;
import com.hometools.apps.almacen.domain.model.FieldType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/** Lo que entra y sale de la API de campos propios. */
public final class CustomFieldDtos {

    private CustomFieldDtos() {}

    public record CustomFieldRequest(
            @Schema(example = "Garantía hasta") @NotBlank @Size(max = CustomField.NAME_MAX)
            String name,

            @NotNull FieldType type) {}

    public record CustomFieldResponse(UUID id, String name, FieldType type) {

        public static CustomFieldResponse from(CustomField field) {
            return new CustomFieldResponse(field.id(), field.name(), field.type());
        }
    }
}
