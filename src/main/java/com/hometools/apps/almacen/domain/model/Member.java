package com.hometools.apps.almacen.domain.model;

import java.time.Instant;
import java.util.UUID;

/**
 * Una persona dentro de un espacio.
 *
 * @param userId identificador seudónimo de Auth0; no sale de la app
 * @param name   nombre con el que la persona quiere que la vea su grupo
 */
public record Member(UUID id, UUID spaceId, String userId, String name, MemberRole role, Instant joinedAt) {

    public static final int NAME_MAX = 80;

    public Member {
        name = Text.required("memberName", name, NAME_MAX);
    }

    public boolean isOwner() {
        return role == MemberRole.OWNER;
    }

    public Member withRole(MemberRole newRole) {
        return new Member(id, spaceId, userId, name, newRole, joinedAt);
    }
}
