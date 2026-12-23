package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.SpaceService;
import com.hometools.apps.almacen.domain.model.InvitationCode;
import com.hometools.apps.almacen.domain.model.Membership;
import com.hometools.apps.almacen.infrastructure.web.dto.SpaceDtos.ChangeRoleRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.SpaceDtos.CreateSpaceRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.SpaceDtos.EditSpaceRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.SpaceDtos.InvitationResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.SpaceDtos.JoinSpaceRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.SpaceDtos.MemberResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.SpaceDtos.SpaceResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/** Adaptador de entrada REST de los espacios compartidos. Todo exige el rol HOGAR y ser miembro. */
@RestController
@RequestMapping("/api/v1/spaces")
@Tag(name = "Espacios", description = "Una casa o una empresa que comparte su almacén")
@SecurityRequirement(name = "bearer")
class SpaceController {

    private final SpaceService service;

    SpaceController(SpaceService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Mis espacios")
    List<SpaceResponse> mine(@AuthenticationPrincipal Jwt jwt) {
        return service.mine(jwt.getSubject()).stream().map(SpaceResponse::from).toList();
    }

    @PostMapping
    @Operation(summary = "Crear un espacio", description = "Quien lo crea es su propietario")
    ResponseEntity<SpaceResponse> create(
            @Valid @RequestBody CreateSpaceRequest request, @AuthenticationPrincipal Jwt jwt) {
        Membership created = service.create(request.name(), request.kind(), request.memberName(), jwt.getSubject());
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .build(created.space().id());
        return ResponseEntity.created(location).body(SpaceResponse.from(created));
    }

    @PostMapping("/join")
    @Operation(summary = "Entrar en un espacio con un código", description = "Cada código sirve una vez")
    SpaceResponse join(@Valid @RequestBody JoinSpaceRequest request, @AuthenticationPrincipal Jwt jwt) {
        return SpaceResponse.from(
                service.join(new InvitationCode(request.code()), request.memberName(), jwt.getSubject()));
    }

    @PutMapping("/{spaceId}")
    @Operation(summary = "Cambiar el nombre o el tipo", description = "Solo propietarios")
    SpaceResponse edit(
            @PathVariable UUID spaceId,
            @Valid @RequestBody EditSpaceRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return SpaceResponse.from(service.edit(spaceId, request.name(), request.kind(), jwt.getSubject()));
    }

    @DeleteMapping("/{spaceId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Borrar el espacio con todos sus objetos", description = "Solo propietarios")
    void delete(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        service.delete(spaceId, jwt.getSubject());
    }

    @PostMapping("/{spaceId}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Crear un código de invitación", description = "Solo propietarios. Caduca en 7 días")
    InvitationResponse invite(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return InvitationResponse.from(service.invite(spaceId, jwt.getSubject()));
    }

    @GetMapping("/{spaceId}/members")
    @Operation(summary = "Miembros del espacio")
    List<MemberResponse> members(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return service.members(spaceId, jwt.getSubject()).stream()
                .map(member -> MemberResponse.from(member, jwt.getSubject()))
                .toList();
    }

    @PutMapping("/{spaceId}/members/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Cambiar el rol de un miembro", description = "Solo propietarios")
    void changeRole(
            @PathVariable UUID spaceId,
            @PathVariable UUID memberId,
            @Valid @RequestBody ChangeRoleRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        service.changeRole(spaceId, memberId, request.role(), jwt.getSubject());
    }

    @DeleteMapping("/{spaceId}/members/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Sacar a un miembro o salir del espacio", description = "Sacar a otros: solo propietarios")
    void removeMember(@PathVariable UUID spaceId, @PathVariable UUID memberId, @AuthenticationPrincipal Jwt jwt) {
        service.removeMember(spaceId, memberId, jwt.getSubject());
    }
}
