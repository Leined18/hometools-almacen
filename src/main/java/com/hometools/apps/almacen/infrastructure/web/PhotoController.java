package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.PhotoService;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ReceiptFile;
import com.hometools.apps.almacen.infrastructure.web.dto.ItemDtos.ItemResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.PlaceDtos.PlaceResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.io.IOException;
import java.time.Duration;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Adaptador de entrada REST de las fotos de los objetos y de los lugares. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Objetos")
@SecurityRequirement(name = "bearer")
class PhotoController {

    /** Otra foto es otro id: la misma no cambia nunca. Solo en el navegador de la persona. */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofDays(30)).cachePrivate().immutable();

    private final PhotoService service;

    PhotoController(PhotoService service) {
        this.service = service;
    }

    @PutMapping(path = "/items/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Poner o cambiar la foto de un objeto", description = "JPEG, PNG o WebP de hasta 300 KB")
    ResponseEntity<ItemResponse> put(
            @PathVariable UUID id,
            @RequestParam MultipartFile file,
            @RequestParam(defaultValue = "false") boolean fromCatalog,
            @AuthenticationPrincipal Jwt jwt)
            throws IOException {
        return answer(service.put(id, ReceiptFile.of(file.getBytes()), fromCatalog, jwt.getSubject()));
    }

    @DeleteMapping("/items/{id}/photo")
    @Operation(summary = "Quitar la foto de un objeto")
    ResponseEntity<ItemResponse> remove(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return answer(service.remove(id, jwt.getSubject()));
    }

    @PostMapping(path = "/spaces/{spaceId}/places/{placeId}/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Añadir una foto a un lugar",
            description = "Solo propietarios. JPEG, PNG o WebP de hasta 300 KB. Pasa a ser la que se enseña")
    PlaceResponse addToPlace(
            @PathVariable UUID spaceId,
            @PathVariable UUID placeId,
            @RequestParam MultipartFile file,
            @AuthenticationPrincipal Jwt jwt)
            throws IOException {
        return PlaceResponse.from(
                service.addToPlace(spaceId, placeId, ReceiptFile.of(file.getBytes()), jwt.getSubject()));
    }

    @DeleteMapping("/spaces/{spaceId}/places/{placeId}/photos/{photoId}")
    @Operation(summary = "Quitar una foto de un lugar", description = "Solo propietarios")
    PlaceResponse removeFromPlace(
            @PathVariable UUID spaceId,
            @PathVariable UUID placeId,
            @PathVariable UUID photoId,
            @AuthenticationPrincipal Jwt jwt) {
        return PlaceResponse.from(service.removeFromPlace(spaceId, placeId, photoId, jwt.getSubject()));
    }

    @GetMapping("/photos/{id}")
    @Operation(summary = "La foto de un objeto o de un lugar")
    ResponseEntity<byte[]> get(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        ReceiptFile file = service.get(id, jwt.getSubject());
        return ResponseEntity.ok()
                .cacheControl(CACHE)
                .contentType(MediaType.parseMediaType(file.contentType()))
                .body(file.bytes());
    }

    private static ResponseEntity<ItemResponse> answer(Item item) {
        return ResponseEntity.ok().eTag(ETags.of(item.version())).body(ItemResponse.from(item));
    }
}
