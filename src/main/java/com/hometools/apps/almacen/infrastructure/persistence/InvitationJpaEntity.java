package com.hometools.apps.almacen.infrastructure.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "space_invitation")
class InvitationJpaEntity {

    @Id
    @Column(name = "code_hash", length = 64)
    String codeHash;

    @Column(name = "space_id", nullable = false)
    UUID spaceId;

    @Column(name = "expires_at", nullable = false)
    Instant expiresAt;

    protected InvitationJpaEntity() {}

    InvitationJpaEntity(String codeHash, UUID spaceId, Instant expiresAt) {
        this.codeHash = codeHash;
        this.spaceId = spaceId;
        this.expiresAt = expiresAt;
    }
}
