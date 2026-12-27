package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.PersonInvitationService;
import com.hometools.apps.almacen.domain.model.PersonKey;
import com.hometools.apps.almacen.infrastructure.web.dto.PersonInvitationDtos.AcceptRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.PersonInvitationDtos.InvitePersonRequest;
import com.hometools.apps.almacen.infrastructure.web.dto.PersonInvitationDtos.ReceivedResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.PersonInvitationDtos.SentResponse;
import com.hometools.apps.almacen.infrastructure.web.dto.SpaceDtos.SpaceResponse;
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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Adaptador de entrada REST de las invitaciones a personas concretas de VitaTools. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Invitaciones", description = "Invitar a alguien de VitaTools, que decide si entra")
@SecurityRequirement(name = "bearer")
class PersonInvitationController {

    private final PersonInvitationService service;

    PersonInvitationController(PersonInvitationService service) {
        this.service = service;
    }

    @GetMapping("/spaces/{spaceId}/person-invitations")
    @Operation(summary = "Invitaciones sin contestar", description = "Solo propietarios")
    List<SentResponse> pending(@PathVariable UUID spaceId, @AuthenticationPrincipal Jwt jwt) {
        return service.pending(spaceId, jwt.getSubject()).stream()
                .map(SentResponse::from)
                .toList();
    }

    @PostMapping("/spaces/{spaceId}/person-invitations")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Invitar a una persona", description = "Solo propietarios. Caduca en 30 días")
    SentResponse invite(
            @PathVariable UUID spaceId,
            @Valid @RequestBody InvitePersonRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return SentResponse.from(
                service.invite(spaceId, new PersonKey(request.person()), request.name(), jwt.getSubject()));
    }

    @DeleteMapping("/spaces/{spaceId}/person-invitations/{invitationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Anular una invitación", description = "Solo propietarios")
    void cancel(@PathVariable UUID spaceId, @PathVariable UUID invitationId, @AuthenticationPrincipal Jwt jwt) {
        service.cancel(spaceId, invitationId, jwt.getSubject());
    }

    @GetMapping("/invitations")
    @Operation(summary = "Invitaciones que me han enviado")
    List<ReceivedResponse> received(@AuthenticationPrincipal Jwt jwt) {
        return service.received(jwt.getSubject()).stream()
                .map(ReceivedResponse::from)
                .toList();
    }

    @PostMapping("/invitations/{invitationId}/accept")
    @Operation(summary = "Aceptar una invitación", description = "Devuelve el espacio en el que se entra")
    SpaceResponse accept(
            @PathVariable UUID invitationId,
            @Valid @RequestBody AcceptRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return SpaceResponse.from(service.accept(invitationId, request.memberName(), jwt.getSubject()));
    }

    @DeleteMapping("/invitations/{invitationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Rechazar una invitación")
    void decline(@PathVariable UUID invitationId, @AuthenticationPrincipal Jwt jwt) {
        service.decline(invitationId, jwt.getSubject());
    }
}
