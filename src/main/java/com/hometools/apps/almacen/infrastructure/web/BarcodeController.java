package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.BarcodeService;
import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.ScannedProduct;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Adaptador de entrada REST de los códigos de barras. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Compras")
@SecurityRequirement(name = "bearer")
class BarcodeController {

    private final BarcodeService service;

    BarcodeController(BarcodeService service) {
        this.service = service;
    }

    @GetMapping("/spaces/{spaceId}/barcodes/{code}")
    @Operation(
            summary = "Qué producto es un código de barras",
            description = "Primero, como se guardó en este espacio; si es nuevo, como lo llama el catálogo público."
                    + " Sin nombre si nadie lo conoce. No guarda nada")
    ScannedProduct identify(@PathVariable UUID spaceId, @PathVariable String code, @AuthenticationPrincipal Jwt jwt) {
        return service.identify(spaceId, new Barcode(code), jwt.getSubject());
    }
}
