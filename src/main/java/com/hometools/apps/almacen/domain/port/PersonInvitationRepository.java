package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.PersonInvitation;
import com.hometools.apps.almacen.domain.model.PersonKey;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: invitaciones a personas concretas que aún no han contestado. */
public interface PersonInvitationRepository {

    void save(PersonInvitation invitation);

    Optional<PersonInvitation> findById(UUID id);

    List<PersonInvitation> findBySpace(UUID spaceId);

    List<PersonInvitation> findByPerson(PersonKey person);

    /** Devuelve {@code false} si ya no estaba: así no se acepta dos veces. */
    boolean delete(UUID id);

    void deleteExpired(Instant now);
}
