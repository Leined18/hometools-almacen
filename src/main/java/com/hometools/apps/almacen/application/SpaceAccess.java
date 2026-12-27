package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Membership;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.util.UUID;

/** La única puerta a los datos de un espacio: todos los casos de uso pasan por aquí. */
class SpaceAccess {

    static final int MAX_SPACES = 20;

    private final SpaceRepository spaces;

    SpaceAccess(SpaceRepository spaces) {
        this.spaces = spaces;
    }

    Membership requireMember(UUID spaceId, String userId) {
        return spaces.findMembership(spaceId, userId)
                .orElseThrow(() -> new NotFoundException("Este espacio no existe o ya no tienes acceso"));
    }

    Membership requireOwner(UUID spaceId, String userId) {
        Membership membership = requireMember(spaceId, userId);
        if (!membership.member().isOwner()) {
            throw new OwnerRequiredException();
        }
        return membership;
    }

    void requireRoomForAnotherSpace(String userId) {
        if (spaces.findMemberships(userId).size() >= MAX_SPACES) {
            throw new ConflictException("too-many-spaces", "Puedes estar como máximo en " + MAX_SPACES + " espacios");
        }
    }
}
