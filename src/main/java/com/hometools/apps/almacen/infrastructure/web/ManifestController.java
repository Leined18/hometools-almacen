package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.infrastructure.web.dto.ManifestResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.info.BuildProperties;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Manifiesto público de la app (contrato de ADR-001). */
@RestController
@Tag(name = "Plataforma")
class ManifestController {

    private final ManifestResponse manifest;

    ManifestController(ObjectProvider<BuildProperties> build, @Value("${hometools.manifest.route}") String route) {
        BuildProperties props = build.getIfAvailable();
        this.manifest = new ManifestResponse(
                "almacen",
                "Almacén",
                "Qué tienes, dónde está y cuánto queda, compartido con tu casa o tu empresa.",
                "Hogar",
                "box",
                route,
                props != null ? props.getVersion() : "dev",
                "v3/api-docs",
                true,
                "home");
    }

    @GetMapping("/manifest")
    @Operation(summary = "Manifiesto de la app para el portal")
    ManifestResponse manifest() {
        return manifest;
    }
}
