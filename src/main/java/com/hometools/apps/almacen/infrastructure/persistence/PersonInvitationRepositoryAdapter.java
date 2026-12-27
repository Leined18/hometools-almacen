package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.PersonInvitation;
import com.hometools.apps.almacen.domain.model.PersonKey;
import com.hometools.apps.almacen.domain.port.PersonInvitationRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Adaptador de salida: invitaciones a personas concretas con Spring Data JPA. */
@Component
class PersonInvitationRepositoryAdapter implements PersonInvitationRepository {

    private final PersonInvitationJpaRepository jpa;

    PersonInvitationRepositoryAdapter(PersonInvitationJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public void save(PersonInvitation invitation) {
        jpa.saveAndFlush(new PersonInvitationJpaEntity(invitation));
    }

    @Override
    public Optional<PersonInvitation> findById(UUID id) {
        return jpa.findById(id).map(PersonInvitationJpaEntity::toDomain);
    }

    @Override
    public List<PersonInvitation> findBySpace(UUID spaceId) {
        return toDomain(jpa.findBySpaceIdOrderByExpiresAt(spaceId));
    }

    @Override
    public List<PersonInvitation> findByPerson(PersonKey person) {
        return toDomain(jpa.findByPersonKeyOrderByExpiresAt(person.value()));
    }

    @Override
    public boolean delete(UUID id) {
        return jpa.deleteInvitation(id) == 1;
    }

    @Override
    public void deleteExpired(Instant now) {
        jpa.deleteExpired(now);
    }

    private static List<PersonInvitation> toDomain(List<PersonInvitationJpaEntity> entities) {
        return entities.stream().map(PersonInvitationJpaEntity::toDomain).toList();
    }
}
