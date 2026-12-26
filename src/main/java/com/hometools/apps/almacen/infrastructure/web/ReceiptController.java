package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.ReceiptService;
import com.hometools.apps.almacen.domain.model.Receipt;
import com.hometools.apps.almacen.domain.model.ReceiptFile;
import com.hometools.apps.almacen.infrastructure.web.dto.ReceiptResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.io.IOException;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Adaptador de entrada REST de los tiques. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Tiques")
@SecurityRequirement(name = "bearer")
class ReceiptController {

    private final ReceiptService service;

    ReceiptController(ReceiptService service) {
        this.service = service;
    }

    @PostMapping(path = "/spaces/{spaceId}/receipts", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Guardar un tique y unirlo a sus compras y gastos",
            description = "Foto (JPEG, PNG o WebP) o PDF de hasta 5 MB. 409 si alguno ya tiene tique")
    ReceiptResponse add(
            @PathVariable UUID spaceId,
            @RequestParam MultipartFile file,
            @RequestParam(defaultValue = "") Set<UUID> purchaseIds,
            @RequestParam(defaultValue = "") Set<UUID> expenseIds,
            @AuthenticationPrincipal Jwt jwt)
            throws IOException {
        Receipt receipt =
                service.add(spaceId, ReceiptFile.of(file.getBytes()), purchaseIds, expenseIds, jwt.getSubject());
        return new ReceiptResponse(receipt.id());
    }

    @GetMapping("/receipts/{id}")
    @Operation(summary = "La foto o el PDF")
    ResponseEntity<byte[]> get(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        ReceiptFile file = service.get(id, jwt.getSubject()).file();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("tique." + file.extension())
                                .build()
                                .toString())
                .body(file.bytes());
    }

    @DeleteMapping("/receipts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Quitar un tique", description = "Sus compras y gastos se quedan")
    void delete(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        service.delete(id, jwt.getSubject());
    }
}
