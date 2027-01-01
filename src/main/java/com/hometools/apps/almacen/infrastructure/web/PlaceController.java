package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.PlaceService;
import com.hometools.apps.almacen.infrastructure.web.dto.PlaceDtos.PlaceRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.PlaceDtos.PlaceResponse;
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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Adaptador de entrada REST de los lugares de un espacio. */
@RestController
@RequestMapping("/api/v1/spaces/{spaceId}/places")
@Tag(name = "Lugares", description = "Dónde se guardan las cosas: cocina, baño, garaje...")
@SecurityRequirement(name = "bearer")
class PlaceController {

    private final PlaceService service;

    PlaceController(PlaceService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Lugares del espacio")
    List<PlaceResponse> list(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return service.list(spaceId, jwt.getSubject()).stream()
                .map(PlaceResponse::from)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Añadir un lugar", description = "También se crean solos al escribirlos en un objeto")
    PlaceResponse add(
            @PathVariable UUID spaceId, @Valid @RequestBody PlaceRequest request, @AuthenticationPrincipal Jwt jwt) {
        return PlaceResponse.from(service.add(spaceId, request.name(), request.picture(), jwt.getSubject()));
    }

    @PutMapping("/{placeId}")
    @Operation(summary = "Cambiar el nombre de un lugar o cómo se ve", description = "Solo propietarios")
    PlaceResponse edit(
            @PathVariable UUID spaceId,
            @PathVariable UUID placeId,
            @Valid @RequestBody PlaceRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return PlaceResponse.from(
                service.edit(spaceId, placeId, request.name(), request.picture(), request.photoId(), jwt.getSubject()));
    }

    @DeleteMapping("/{placeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Borrar un lugar, no lo que hay en él",
            description = "Solo propietarios. Sus cosas pasan a moveTo o quedan sin colocar")
    void delete(
            @PathVariable UUID spaceId,
            @PathVariable UUID placeId,
            @RequestParam(required = false) UUID moveTo,
            @AuthenticationPrincipal Jwt jwt) {
        service.delete(spaceId, placeId, moveTo, jwt.getSubject());
    }
}
