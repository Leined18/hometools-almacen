package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.BudgetService;
import com.hometools.apps.almacen.infrastructure.web.dto.BudgetDtos.BudgetRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.BudgetDtos.BudgetResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.BudgetDtos.ExpenseRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.BudgetDtos.ExpenseResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.BudgetDtos.MerchantResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.BudgetDtos.ShareRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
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

/** Adaptador de entrada REST del presupuesto mensual y los gastos sueltos. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Presupuesto")
@SecurityRequirement(name = "bearer")
class BudgetController {

    private final BudgetService service;

    BudgetController(BudgetService service) {
        this.service = service;
    }

    @GetMapping("/spaces/{spaceId}/budget")
    @Operation(
            summary = "Las cuentas del mes",
            description =
                    "Sin month, el actual. Al empezar un mes se repite el presupuesto del anterior, sin confirmar")
    BudgetResponse summary(
            @PathVariable UUID spaceId,
            @RequestParam(required = false) @DateTimeFormat(pattern = "uuuu-MM") YearMonth month,
            @AuthenticationPrincipal Jwt jwt) {
        return BudgetResponse.from(service.summary(spaceId, month, jwt.getSubject()));
    }

    @PutMapping("/spaces/{spaceId}/budget")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Fijar el presupuesto mensual y su reparto", description = "Solo propietarios")
    void save(@PathVariable UUID spaceId, @Valid @RequestBody BudgetRequest request, @AuthenticationPrincipal Jwt jwt) {
        service.save(spaceId, request.amount(), request.sharesByPlace(), jwt.getSubject());
    }

    @GetMapping("/spaces/{spaceId}/budget/suggestion")
    @Operation(
            summary = "Reparto que se propone según lo gastado",
            description = "Los lugares que no salen gastan de lo común. Con amount, para ese presupuesto")
    List<ShareRequest> suggestion(
            @PathVariable UUID spaceId,
            @RequestParam(required = false) BigDecimal amount,
            @AuthenticationPrincipal Jwt jwt) {
        return service.suggest(spaceId, amount, jwt.getSubject()).entrySet().stream()
                .map(share -> new ShareRequest(share.getKey(), share.getValue()))
                .toList();
    }

    @DeleteMapping("/spaces/{spaceId}/budget")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Quitar el presupuesto, no los gastos", description = "Solo propietarios")
    void delete(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        service.delete(spaceId, jwt.getSubject());
    }

    @GetMapping("/spaces/{spaceId}/merchants")
    @Operation(
            summary = "Comercios donde se ha comprado y cuánto se ha gastado en cada uno",
            description = "De más a menos. Sin month, desde siempre")
    List<MerchantResponse> merchants(
            @PathVariable UUID spaceId,
            @RequestParam(required = false) @DateTimeFormat(pattern = "uuuu-MM") YearMonth month,
            @AuthenticationPrincipal Jwt jwt) {
        return service.merchants(spaceId, month, jwt.getSubject()).stream()
                .map(merchant -> new MerchantResponse(merchant.name(), merchant.total()))
                .toList();
    }

    @GetMapping("/spaces/{spaceId}/expenses")
    @Operation(summary = "Gastos sueltos de un mes", description = "Sin month, el actual. Primero lo más reciente")
    List<ExpenseResponse> expenses(
            @PathVariable UUID spaceId,
            @RequestParam(required = false) @DateTimeFormat(pattern = "uuuu-MM") YearMonth month,
            @AuthenticationPrincipal Jwt jwt) {
        return service.expenses(spaceId, month, jwt.getSubject()).stream()
                .map(ExpenseResponse::from)
                .toList();
    }

    @PostMapping("/spaces/{spaceId}/expenses")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Apuntar un gasto que no viene de la lista")
    ExpenseResponse addExpense(
            @PathVariable UUID spaceId, @Valid @RequestBody ExpenseRequest request, @AuthenticationPrincipal Jwt jwt) {
        return ExpenseResponse.from(service.addExpense(
                spaceId,
                request.concept(),
                request.amount(),
                request.location(),
                request.spentOn(),
                request.kind(),
                jwt.getSubject()));
    }

    @DeleteMapping("/expenses/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Borrar un gasto")
    void deleteExpense(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        service.deleteExpense(id, jwt.getSubject());
    }
}
