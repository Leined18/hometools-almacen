package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Member;
import com.hometools.apps.almacen.domain.model.PersonInvitation;
import com.hometools.apps.almacen.domain.model.PersonKey;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "person_invitation")
class PersonInvitationJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false)
    UUID spaceId;

    @Column(name = "person_key", nullable = false, length = 64)
    String personKey;

    @Column(nullable = false, length = Member.NAME_MAX)
    String name;

    @Column(name = "invited_by", nullable = false, length = Member.NAME_MAX)
    String invitedBy;

    @Column(name = "expires_at", nullable = false)
    Instant expiresAt;

    protected PersonInvitationJpaEntity() {}

    PersonInvitationJpaEntity(PersonInvitation invitation) {
        this.id = invitation.id();
        this.spaceId = invitation.spaceId();
        this.personKey = invitation.person().value();
        this.name = invitation.name();
        this.invitedBy = invitation.invitedBy();
        this.expiresAt = invitation.expiresAt();
    }

    PersonInvitation toDomain() {
        return new PersonInvitation(id, spaceId, new PersonKey(personKey), name, invitedBy, expiresAt);
    }
}
