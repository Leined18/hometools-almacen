package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.application.PersonInvitationService.Received;
import com.hometools.apps.almacen.domain.model.Member;
import com.hometools.apps.almacen.domain.model.PersonInvitation;
import com.hometools.apps.almacen.domain.model.SpaceKind;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

/** Lo que entra y sale de la API de invitaciones a personas concretas. */
public final class PersonInvitationDtos {

    private PersonInvitationDtos() {}

    public record InvitePersonRequest(
            @Schema(description = "La clave que da Administración en /api/v1/people") @NotBlank
            String person,

            @Schema(example = "Ana") @NotBlank @Size(max = Member.NAME_MAX)
            String name) {}

    public record AcceptRequest(
            @Schema(description = "Cómo te verán los demás miembros", example = "Ana")
            @NotBlank
            @Size(max = Member.NAME_MAX)
            String memberName) {}

    @Schema(description = "Una invitación que espera respuesta, para quien la envió")
    public record SentResponse(UUID id, String person, String name, Instant expiresAt) {

        public static SentResponse from(PersonInvitation invitation) {
            return new SentResponse(
                    invitation.id(), invitation.person().value(), invitation.name(), invitation.expiresAt());
        }
    }

    @Schema(description = "Una invitación para quien la recibe")
    public record ReceivedResponse(UUID id, String space, SpaceKind kind, String invitedBy, Instant expiresAt) {

        public static ReceivedResponse from(Received received) {
            PersonInvitation invitation = received.invitation();
            return new ReceivedResponse(
                    invitation.id(),
                    received.space().name(),
                    received.space().kind(),
                    invitation.invitedBy(),
                    invitation.expiresAt());
        }
    }
}
