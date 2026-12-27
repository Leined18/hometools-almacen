package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.application.SpaceService.NewInvitation;
import com.hometools.apps.almacen.domain.model.Member;
import com.hometools.apps.almacen.domain.model.MemberRole;
import com.hometools.apps.almacen.domain.model.Membership;
import com.hometools.apps.almacen.domain.model.PersonKey;
import com.hometools.apps.almacen.domain.model.Space;
import com.hometools.apps.almacen.domain.model.SpaceKind;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

/** Lo que entra y sale de la API de espacios. Nunca se expone el identificador de Auth0 de nadie. */
public final class SpaceDtos {

    private SpaceDtos() {}

    @Schema(description = "Datos para crear un espacio")
    public record CreateSpaceRequest(
            @Schema(example = "Mi casa") @NotBlank @Size(max = Space.NAME_MAX)
            String name,

            @NotNull SpaceKind kind,

            @Schema(description = "Cómo te verán los demás miembros", example = "Ana")
            @NotBlank
            @Size(max = Member.NAME_MAX)
            String memberName) {}

    public record EditSpaceRequest(
            @NotBlank @Size(max = Space.NAME_MAX) String name,
            @NotNull SpaceKind kind) {}

    @Schema(description = "Entrar en un espacio con un código de invitación")
    public record JoinSpaceRequest(
            @Schema(example = "ABCDE-FGHJK") @NotBlank @Size(max = 40)
            String code,

            @NotBlank @Size(max = Member.NAME_MAX) String memberName) {}

    public record ChangeRoleRequest(@NotNull MemberRole role) {}

    public record SpaceResponse(
            UUID id,
            String name,
            SpaceKind kind,
            @Schema(description = "Tu rol en el espacio") MemberRole role) {

        public static SpaceResponse from(Membership membership) {
            Space space = membership.space();
            return new SpaceResponse(
                    space.id(), space.name(), space.kind(), membership.member().role());
        }
    }

    public record MemberResponse(
            UUID id,
            String name,
            MemberRole role,
            @Schema(description = "Eres tú") boolean me,

            @Schema(description = "La misma clave que da Administración en /api/v1/people")
            String person) {

        public static MemberResponse from(Member member, String userId) {
            return new MemberResponse(
                    member.id(),
                    member.name(),
                    member.role(),
                    member.userId().equals(userId),
                    PersonKey.of(member.userId()).value());
        }
    }

    public record InvitationResponse(
            @Schema(description = "De un solo uso; no se puede volver a consultar", example = "ABCDE-FGHJK")
            String code,

            Instant expiresAt) {

        public static InvitationResponse from(NewInvitation invitation) {
            return new InvitationResponse(invitation.code().formatted(), invitation.expiresAt());
        }
    }
}
