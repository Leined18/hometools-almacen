package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.InvitationCode;
import com.hometools.apps.almacen.domain.model.Member;
import com.hometools.apps.almacen.domain.model.MemberRole;
import com.hometools.apps.almacen.domain.model.Membership;
import com.hometools.apps.almacen.domain.model.ShoppingList;
import com.hometools.apps.almacen.domain.model.Space;
import com.hometools.apps.almacen.domain.model.SpaceKind;
import com.hometools.apps.almacen.domain.port.ShoppingListRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/**
 * Casos de uso de los espacios compartidos y sus miembros. Siempre queda al menos un propietario.
 *
 * <p>La auditoría anota identificadores, nunca nombres ni códigos de invitación.
 */
@Transactional(readOnly = true)
public class SpaceService {

    /** Una invitación recién creada. El código solo se conoce ahora: no se puede volver a consultar. */
    public record NewInvitation(InvitationCode code, Instant expiresAt) {}

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final SpaceRepository spaces;
    private final ShoppingListRepository lists;
    private final SpaceAccess access;
    private final Clock clock;

    public SpaceService(SpaceRepository spaces, ShoppingListRepository lists, Clock clock) {
        this.spaces = spaces;
        this.lists = lists;
        this.access = new SpaceAccess(spaces);
        this.clock = clock;
    }

    public List<Membership> mine(String userId) {
        return spaces.findMemberships(userId);
    }

    @Transactional
    public Membership create(String name, SpaceKind kind, String memberName, String userId) {
        access.requireRoomForAnotherSpace(userId);
        Space space = new Space(UUID.randomUUID(), name, kind, clock.instant());
        Member owner = newMember(space.id(), userId, memberName, MemberRole.OWNER);
        spaces.save(space);
        spaces.saveMember(owner);
        lists.add(ShoppingList.usualOf(space.id(), kind));
        AUDIT.info("space.created id={} by={}", space.id(), userId);
        return new Membership(space, owner);
    }

    /** Si pasa de casa a empresa, o al revés, cambia la lista habitual. Las demás son de la persona y se quedan. */
    @Transactional
    public Membership edit(UUID spaceId, String name, SpaceKind kind, String userId) {
        Membership current = access.requireOwner(spaceId, userId);
        Space edited = current.space().edited(name, kind);
        spaces.save(edited);
        if (kind != current.space().kind()) {
            spaces.lock(spaceId);
            ShoppingList usual = ShoppingListService.usualOf(lists.findBySpace(spaceId));
            boolean renamed = !usual.isNamed(
                    ShoppingList.usualOf(spaceId, current.space().kind()).name());
            ShoppingList replacement = ShoppingList.usualOf(spaceId, kind);
            lists.replace(usual, renamed ? replacement.edited(usual.name(), usual.icon()) : replacement);
        }
        AUDIT.info("space.updated id={} by={}", spaceId, userId);
        return new Membership(edited, current.member());
    }

    @Transactional
    public void delete(UUID spaceId, String userId) {
        access.requireOwner(spaceId, userId);
        spaces.delete(spaceId);
        AUDIT.info("space.deleted id={} by={}", spaceId, userId);
    }

    public List<Member> members(UUID spaceId, String userId) {
        access.requireMember(spaceId, userId);
        return spaces.findMembers(spaceId);
    }

    @Transactional
    public NewInvitation invite(UUID spaceId, String userId) {
        access.requireOwner(spaceId, userId);
        Instant now = clock.instant();
        spaces.deleteExpiredInvitations(now);
        InvitationCode code = InvitationCode.random();
        Instant expiresAt = now.plus(InvitationCode.VALIDITY);
        spaces.saveInvitation(code.hash(), spaceId, expiresAt);
        AUDIT.info("space.invited id={} by={}", spaceId, userId);
        return new NewInvitation(code, expiresAt);
    }

    @Transactional
    public Membership join(InvitationCode code, String memberName, String userId) {
        access.requireRoomForAnotherSpace(userId);
        UUID spaceId = spaces.consumeInvitation(code.hash(), clock.instant())
                .orElseThrow(() -> new NotFoundException("El código no es válido, ya se usó o ha caducado"));
        spaces.lock(spaceId);
        if (spaces.findMembership(spaceId, userId).isPresent()) {
            // La excepción deshace la transacción: el código sigue valiendo para otra persona.
            throw new ConflictException("already-member", "Ya formas parte de este espacio");
        }
        spaces.saveMember(newMember(spaceId, userId, memberName, MemberRole.MEMBER));
        AUDIT.info("space.joined id={} by={}", spaceId, userId);
        return access.requireMember(spaceId, userId);
    }

    @Transactional
    public void changeRole(UUID spaceId, UUID memberId, MemberRole role, String userId) {
        spaces.lock(spaceId);
        access.requireOwner(spaceId, userId);
        Member member = findMember(spaceId, memberId);
        if (role != MemberRole.OWNER) {
            ensureAnotherOwner(spaceId, member);
        }
        spaces.saveMember(member.withRole(role));
        AUDIT.info("space.member-role id={} member={} role={} by={}", spaceId, memberId, role, userId);
    }

    /** Un propietario saca a cualquiera; los demás solo pueden salir ellos mismos. */
    @Transactional
    public void removeMember(UUID spaceId, UUID memberId, String userId) {
        spaces.lock(spaceId);
        Membership me = access.requireMember(spaceId, userId);
        if (!me.member().id().equals(memberId)) {
            access.requireOwner(spaceId, userId);
        }
        ensureAnotherOwner(spaceId, findMember(spaceId, memberId));
        spaces.deleteMember(memberId);
        AUDIT.info("space.member-removed id={} member={} by={}", spaceId, memberId, userId);
    }

    private Member newMember(UUID spaceId, String userId, String name, MemberRole role) {
        return new Member(UUID.randomUUID(), spaceId, userId, name, role, clock.instant());
    }

    private Member findMember(UUID spaceId, UUID memberId) {
        return spaces.findMembers(spaceId).stream()
                .filter(member -> member.id().equals(memberId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Esa persona ya no está en el espacio"));
    }

    private void ensureAnotherOwner(UUID spaceId, Member leaving) {
        boolean anotherOwner = spaces.findMembers(spaceId).stream()
                .anyMatch(member -> member.isOwner() && !member.id().equals(leaving.id()));
        if (leaving.isOwner() && !anotherOwner) {
            throw new ConflictException(
                    "last-owner", "Debe quedar un propietario: nombra a otra persona o borra el espacio");
        }
    }
}
