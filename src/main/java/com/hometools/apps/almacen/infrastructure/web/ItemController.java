package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.ItemService;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemFacets;
import com.hometools.apps.almacen.domain.model.ItemSearch;
import com.hometools.apps.almacen.infrastructure.web.dto.ItemDtos.AdjustQuantityRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.ItemDtos.ItemRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.ItemDtos.ItemResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/** Adaptador de entrada REST del inventario. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Objetos")
@SecurityRequirement(name = "bearer")
class ItemController {

    private final ItemService service;

    ItemController(ItemService service) {
        this.service = service;
    }

    @GetMapping("/spaces/{spaceId}/items")
    @Operation(
            summary = "Buscar objetos",
            description =
                    "Por nombre, categoría, ubicación, notas y campos propios. Con expiring, primero lo que antes caduca")
    PageResponse<ItemResponse> search(
            @PathVariable UUID spaceId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String location,
            @RequestParam(defaultValue = "false") boolean unplaced,
            @RequestParam(defaultValue = "false") boolean uncategorized,
            @RequestParam(defaultValue = "false") boolean low,
            @RequestParam(defaultValue = "false") boolean expiring,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "" + ItemSearch.DEFAULT_SIZE) int size,
            @AuthenticationPrincipal Jwt jwt) {
        ItemSearch search = new ItemSearch(q, category, location, unplaced, uncategorized, low, expiring, page, size);
        return PageResponse.from(
                service.search(spaceId, search, jwt.getSubject()).map(ItemResponse::from));
    }

    @GetMapping("/spaces/{spaceId}/facets")
    @Operation(summary = "Categorías en uso, lugares, qué hay en cada uno, avisos y lo que vale lo que hay")
    ItemFacets facets(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return service.facets(spaceId, jwt.getSubject());
    }

    @DeleteMapping("/spaces/{spaceId}/categories")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Eliminar una categoría, no lo que hay en ella",
            description = "Solo propietarios. Sus objetos y lo apuntado en las listas quedan sin categoría")
    void deleteCategory(@PathVariable UUID spaceId, @RequestParam String name, @AuthenticationPrincipal Jwt jwt) {
        service.deleteCategory(spaceId, name, jwt.getSubject());
    }

    @PostMapping("/spaces/{spaceId}/items")
    @Operation(summary = "Añadir un objeto")
    ResponseEntity<ItemResponse> create(
            @PathVariable UUID spaceId, @Valid @RequestBody ItemRequest request, @AuthenticationPrincipal Jwt jwt) {
        Item created = service.create(spaceId, request.toDetails(), jwt.getSubject());
        URI location = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/v1/items/{id}")
                .build(created.id());
        return withETag(ResponseEntity.created(location), created);
    }

    @GetMapping("/items/{id}")
    @Operation(summary = "Obtener un objeto", description = "Devuelve su versión en la cabecera ETag")
    ResponseEntity<ItemResponse> get(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return withETag(ResponseEntity.ok(), service.get(id, jwt.getSubject()));
    }

    @PutMapping("/items/{id}")
    @Operation(
            summary = "Modificar un objeto",
            description = "Envía en If-Match el ETag que leíste para no pisar cambios de otra persona (412)")
    ResponseEntity<ItemResponse> update(
            @PathVariable UUID id,
            @Valid @RequestBody ItemRequest request,
            @RequestHeader(name = "If-Match", required = false) String ifMatch,
            @AuthenticationPrincipal Jwt jwt) {
        Item updated = service.update(id, request.toDetails(), ETags.parseVersion(ifMatch), jwt.getSubject());
        return withETag(ResponseEntity.ok(), updated);
    }

    @PostMapping("/items/{id}/quantity")
    @Operation(summary = "Sumar o restar unidades", description = "Seguro aunque dos personas lo hagan a la vez")
    ResponseEntity<ItemResponse> adjustQuantity(
            @PathVariable UUID id,
            @Valid @RequestBody AdjustQuantityRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return withETag(ResponseEntity.ok(), service.adjustQuantity(id, request.delta(), jwt.getSubject()));
    }

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Borrar un objeto")
    void delete(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        service.delete(id, jwt.getSubject());
    }

    private static ResponseEntity<ItemResponse> withETag(ResponseEntity.BodyBuilder builder, Item item) {
        return builder.eTag(ETags.of(item.version())).body(ItemResponse.from(item));
    }
}
