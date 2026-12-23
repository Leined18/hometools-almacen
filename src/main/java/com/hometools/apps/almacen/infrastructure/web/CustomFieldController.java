package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.CustomFieldService;
import com.hometools.apps.almacen.infrastructure.web.dto.CustomFieldDtos.CustomFieldRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.CustomFieldDtos.CustomFieldResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Adaptador de entrada REST de los campos propios de un espacio. */
@RestController
@RequestMapping("/api/v1/spaces/{spaceId}/fields")
@Tag(name = "Campos propios", description = "Datos extra que cada espacio añade a sus objetos")
@SecurityRequirement(name = "bearer")
class CustomFieldController {

    private final CustomFieldService service;

    CustomFieldController(CustomFieldService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Campos propios del espacio")
    List<CustomFieldResponse> list(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return service.list(spaceId, jwt.getSubject()).stream()
                .map(CustomFieldResponse::from)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Añadir un campo", description = "Solo propietarios")
    CustomFieldResponse add(
            @PathVariable UUID spaceId,
            @Valid @RequestBody CustomFieldRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return CustomFieldResponse.from(service.add(spaceId, request.name(), request.type(), jwt.getSubject()));
    }

    @DeleteMapping("/{fieldId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Borrar un campo y sus valores", description = "Solo propietarios")
    void delete(@PathVariable UUID spaceId, @PathVariable UUID fieldId, @AuthenticationPrincipal Jwt jwt) {
        service.delete(spaceId, fieldId, jwt.getSubject());
    }
}
