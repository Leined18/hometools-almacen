package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.ItemService;
import com.hometools.apps.almacen.infrastructure.web.dto.SearchHitResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Contrato del buscador universal (ADR-006 de VitaTools): el gateway llama aquí con la consulta y el token de la
 * persona. Solo busca en sus espacios. La consulta no se guarda ni se escribe en los logs.
 */
@RestController
@Tag(name = "Plataforma")
@SecurityRequirement(name = "bearer")
class SearchController {

    static final int MAX_QUERY = 200;

    private final ItemService service;

    SearchController(ItemService service) {
        this.service = service;
    }

    @GetMapping("/search")
    @Operation(summary = "Buscar en todos mis espacios", description = "Para el buscador de la portada")
    List<SearchHitResponse> search(
            @RequestParam @Size(max = MAX_QUERY) String q,
            @RequestParam(defaultValue = "5") int limit,
            @AuthenticationPrincipal Jwt jwt) {
        return service.findMatches(q, limit, jwt.getSubject()).stream()
                .map(SearchHitResponse::from)
                .toList();
    }
}
