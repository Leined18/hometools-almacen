package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.ShoppingListService;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.EditListRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.ListResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.NewListRequest;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Adaptador de entrada REST de las listas de compras de un espacio. */
@RestController
@RequestMapping("/api/v1/spaces/{spaceId}/lists")
@Tag(name = "Compras")
@SecurityRequirement(name = "bearer")
class ShoppingListController {

    private final ShoppingListService service;

    ShoppingListController(ShoppingListService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Las listas de compras del espacio", description = "La habitual existe siempre")
    List<ListResponse> list(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return service.list(spaceId, jwt.getSubject()).stream()
                .map(ListResponse::from)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Crear una lista", description = "Hasta 12. Con template, una de las propuestas")
    ListResponse add(
            @PathVariable UUID spaceId, @Valid @RequestBody NewListRequest request, @AuthenticationPrincipal Jwt jwt) {
        return ListResponse.from(
                service.add(spaceId, request.template(), request.name(), request.icon(), jwt.getSubject()));
    }

    @PutMapping("/{code}")
    @Operation(summary = "Cambiar el nombre y el icono de una lista")
    ListResponse edit(
            @PathVariable UUID spaceId,
            @PathVariable String code,
            @Valid @RequestBody EditListRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ListResponse.from(service.edit(spaceId, code, request.name(), request.icon(), jwt.getSubject()));
    }

    @DeleteMapping("/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Borrar una lista, no lo apuntado en ella", description = "Pasa a la habitual")
    void delete(@PathVariable UUID spaceId, @PathVariable String code, @AuthenticationPrincipal Jwt jwt) {
        service.delete(spaceId, code, jwt.getSubject());
    }
}
