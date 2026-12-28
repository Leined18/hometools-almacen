package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.WeeklyCheckService;
import com.hometools.apps.almacen.domain.model.WeeklyCheck;
import com.hometools.apps.almacen.infrastructure.web.dto.ItemDtos.CheckAnswerRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.ItemDtos.ItemResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Adaptador de entrada REST del repaso de la semana. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Repaso semanal", description = "Cinco preguntas a la semana para que el inventario siga siendo verdad")
@SecurityRequirement(name = "bearer")
class WeeklyCheckController {

    private final WeeklyCheckService service;

    WeeklyCheckController(WeeklyCheckService service) {
        this.service = service;
    }

    @GetMapping("/checks")
    @Operation(summary = "En qué espacios míos queda algo por repasar esta semana")
    List<WeeklyCheck> pending(@AuthenticationPrincipal Jwt jwt) {
        return service.pending(jwt.getSubject());
    }

    @GetMapping("/spaces/{spaceId}/checks")
    @Operation(summary = "Lo que falta por repasar en un espacio", description = "Primero lo que nadie toca hace más")
    List<ItemResponse> questions(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return service.questions(spaceId, jwt.getSubject()).stream()
                .map(ItemResponse::from)
                .toList();
    }

    @PostMapping("/items/{id}/check")
    @Operation(summary = "Contestar cuánto queda", description = "Sin cantidad: no se sabe, y no se cambia nada")
    ItemResponse answer(
            @PathVariable UUID id, @RequestBody CheckAnswerRequest request, @AuthenticationPrincipal Jwt jwt) {
        return ItemResponse.from(service.answer(id, request.quantity(), jwt.getSubject()));
    }
}
