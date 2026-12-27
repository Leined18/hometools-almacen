package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.RecurringExpenseService;
import com.hometools.apps.almacen.infrastructure.web.dto.RecurringExpenseDtos.RecurringExpenseRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.RecurringExpenseDtos.RecurringExpenseResponse;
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

/** Adaptador de entrada REST de los gastos que se repiten. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Presupuesto")
@SecurityRequirement(name = "bearer")
class RecurringExpenseController {

    private final RecurringExpenseService service;

    RecurringExpenseController(RecurringExpenseService service) {
        this.service = service;
    }

    @GetMapping("/spaces/{spaceId}/recurring-expenses")
    @Operation(summary = "Gastos que se repiten", description = "Primero el próximo en cobrarse")
    List<RecurringExpenseResponse> list(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return service.list(spaceId, jwt.getSubject()).stream()
                .map(RecurringExpenseResponse::from)
                .toList();
    }

    @PostMapping("/spaces/{spaceId}/recurring-expenses")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Añadir un gasto que se repite",
            description = "Cada vez que llega su fecha se apunta solo entre los gastos del mes")
    RecurringExpenseResponse add(
            @PathVariable UUID spaceId,
            @Valid @RequestBody RecurringExpenseRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return RecurringExpenseResponse.from(service.add(
                spaceId,
                request.concept(),
                request.amount(),
                request.location(),
                request.everyMonths(),
                request.nextOn(),
                jwt.getSubject()));
    }

    @PutMapping("/recurring-expenses/{id}")
    @Operation(summary = "Cambiarlo desde el próximo cobro", description = "Lo ya apuntado no cambia")
    RecurringExpenseResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody RecurringExpenseRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return RecurringExpenseResponse.from(service.update(
                id,
                request.concept(),
                request.amount(),
                request.location(),
                request.everyMonths(),
                request.nextOn(),
                jwt.getSubject()));
    }

    @DeleteMapping("/recurring-expenses/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Dejar de repetirlo", description = "Lo ya apuntado se queda")
    void delete(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        service.delete(id, jwt.getSubject());
    }
}
