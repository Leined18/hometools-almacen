package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Member;
import com.hometools.apps.almacen.domain.model.Membership;
import com.hometools.apps.almacen.domain.model.Space;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: espacios, sus miembros y las invitaciones pendientes. */
public interface SpaceRepository {

    void save(Space space);

    Optional<Space> findById(UUID spaceId);

    /** Borra el espacio con todo lo que contiene. */
    void delete(UUID spaceId);

    /** Serializa los cambios de miembros de un espacio hasta que acabe la transacción. */
    void lock(UUID spaceId);

    /** Reserva el siguiente número de objeto. No se reutilizan, aunque se borren objetos. */
    int nextItemNumber(UUID spaceId);

    List<Membership> findMemberships(String userId);

    Optional<Membership> findMembership(UUID spaceId, String userId);

    List<Member> findMembers(UUID spaceId);

    void saveMember(Member member);

    void deleteMember(UUID memberId);

    void saveInvitation(String codeHash, UUID spaceId, Instant expiresAt);

    /** Gasta la invitación: devuelve su espacio una sola vez, y solo si no ha caducado. */
    Optional<UUID> consumeInvitation(String codeHash, Instant now);

    void deleteExpiredInvitations(Instant now);
}
