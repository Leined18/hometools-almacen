package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.ShoppingService;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import com.hometools.apps.almacen.infrastructure.web.dto.ItemDtos.ItemResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.PageResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.AddShoppingRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.ClearedRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.EditShoppingRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.PurchaseRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.PurchaseResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.RecordPurchasesRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.ShoppingResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.ShoppingDtos.TotalRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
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

/** Adaptador de entrada REST de la lista de compras y su histórico. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Compras")
@SecurityRequirement(name = "bearer")
class ShoppingController {

    private final ShoppingService service;

    ShoppingController(ShoppingService service) {
        this.service = service;
    }

    @GetMapping("/spaces/{spaceId}/shopping")
    @Operation(summary = "Todo lo pendiente de comprar")
    List<ShoppingResponse> list(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return service.list(spaceId, jwt.getSubject()).stream()
                .map(ShoppingResponse::from)
                .toList();
    }

    @PostMapping("/spaces/{spaceId}/shopping")
    @Operation(summary = "Añadir a la lista", description = "409 si ya hay algo pendiente con ese nombre")
    ResponseEntity<ShoppingResponse> add(
            @PathVariable UUID spaceId,
            @Valid @RequestBody AddShoppingRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return withETag(
                ResponseEntity.status(HttpStatus.CREATED),
                service.add(spaceId, request.toNewEntry(), jwt.getSubject()));
    }

    @PutMapping("/shopping/{id}")
    @Operation(
            summary = "Modificar algo de la lista",
            description = "Envía en If-Match el ETag que leíste para no pisar cambios de otra persona (412)")
    ResponseEntity<ShoppingResponse> update(
            @PathVariable UUID id,
            @Valid @RequestBody EditShoppingRequest request,
            @RequestHeader(name = "If-Match", required = false) String ifMatch,
            @AuthenticationPrincipal Jwt jwt) {
        return withETag(
                ResponseEntity.ok(),
                service.update(id, request.toDetails(), ETags.parseVersion(ifMatch), jwt.getSubject()));
    }

    @DeleteMapping("/shopping/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Quitar de la lista sin comprarlo")
    void delete(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        service.delete(id, jwt.getSubject());
    }

    @PostMapping("/shopping/{id}/purchase")
    @Operation(
            summary = "Marcar como comprado",
            description =
                    "Lo guarda en el almacén, lo apunta en el histórico y lo quita de la lista. Devuelve el objeto")
    ResponseEntity<ItemResponse> purchase(
            @PathVariable UUID id, @Valid @RequestBody PurchaseRequest request, @AuthenticationPrincipal Jwt jwt) {
        Item item = service.purchase(
                id, request.quantity(), request.total(), request.location(), request.expiresOn(), jwt.getSubject());
        return ResponseEntity.ok().eTag(ETags.of(item.version())).body(ItemResponse.from(item));
    }

    @GetMapping("/spaces/{spaceId}/purchases")
    @Operation(
            summary = "Histórico de compras",
            description = "Primero lo más reciente. Con cleared, lo que se apartó de la vista")
    PageResponse<PurchaseResponse> history(
            @PathVariable UUID spaceId,
            @RequestParam(defaultValue = "false") boolean cleared,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size,
            @AuthenticationPrincipal Jwt jwt) {
        return PageResponse.from(
                service.history(spaceId, cleared, page, size, jwt.getSubject()).map(PurchaseResponse::from));
    }

    @PostMapping("/spaces/{spaceId}/purchases")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Apuntar un tique entero, todo o nada",
            description = "Suma al objeto que se llame igual o lo crea. Con counted=false solo queda como referencia:"
                    + " no cambia cantidades, lista ni presupuesto, y lo nuevo se crea con cantidad cero. Los servicios no"
                    + " crean objetos")
    List<PurchaseResponse> record(
            @PathVariable UUID spaceId,
            @Valid @RequestBody RecordPurchasesRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return service.record(spaceId, request.toReceipt(), jwt.getSubject()).stream()
                .map(PurchaseResponse::from)
                .toList();
    }

    @GetMapping("/spaces/{spaceId}/purchases/scanned")
    @Operation(
            summary = "Lo que ya se apuntó de un tique",
            description = "Por la huella SHA-256 de su código, en hexadecimal. Vacío si es nuevo")
    List<PurchaseResponse> scanned(
            @PathVariable UUID spaceId, @RequestParam String code, @AuthenticationPrincipal Jwt jwt) {
        return service.recordedFrom(spaceId, code, jwt.getSubject()).stream()
                .map(PurchaseResponse::from)
                .toList();
    }

    @PutMapping("/spaces/{spaceId}/purchases/cleared")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Apartar de la vista todo lo comprado, o recuperarlo",
            description = "No borra nada: sigue contando en el presupuesto")
    void clearAll(
            @PathVariable UUID spaceId, @Valid @RequestBody ClearedRequest request, @AuthenticationPrincipal Jwt jwt) {
        service.clearAll(spaceId, request.cleared(), jwt.getSubject());
    }

    @PutMapping("/purchases/{id}/cleared")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Apartar de la vista una compra, o recuperarla")
    void clear(@PathVariable UUID id, @Valid @RequestBody ClearedRequest request, @AuthenticationPrincipal Jwt jwt) {
        service.clear(id, request.cleared(), jwt.getSubject());
    }

    @PutMapping("/purchases/{id}/total")
    @Operation(summary = "Corregir lo que se pagó", description = "Cambia el presupuesto, no el precio del objeto")
    PurchaseResponse correctTotal(
            @PathVariable UUID id, @RequestBody TotalRequest request, @AuthenticationPrincipal Jwt jwt) {
        return PurchaseResponse.from(service.correctTotal(id, request.total(), jwt.getSubject()));
    }

    private static ResponseEntity<ShoppingResponse> withETag(ResponseEntity.BodyBuilder builder, ShoppingEntry entry) {
        return builder.eTag(ETags.of(entry.version())).body(ShoppingResponse.from(entry));
    }
}
