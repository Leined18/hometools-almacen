package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Member;
import com.hometools.apps.almacen.domain.model.MemberRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "space_member")
class MemberJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false, updatable = false)
    UUID spaceId;

    @Column(name = "user_id", nullable = false, updatable = false, length = 128)
    String userId;

    @Column(nullable = false, length = Member.NAME_MAX)
    String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "member_role", nullable = false, length = 20)
    MemberRole role;

    @Column(name = "joined_at", nullable = false, updatable = false)
    Instant joinedAt;

    protected MemberJpaEntity() {}

    static MemberJpaEntity from(Member member) {
        MemberJpaEntity entity = new MemberJpaEntity();
        entity.id = member.id();
        entity.spaceId = member.spaceId();
        entity.userId = member.userId();
        entity.name = member.name();
        entity.role = member.role();
        entity.joinedAt = member.joinedAt();
        return entity;
    }

    Member toDomain() {
        return new Member(id, spaceId, userId, name, role, joinedAt);
    }
}
