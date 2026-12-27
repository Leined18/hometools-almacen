package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Member;
import com.hometools.apps.almacen.domain.model.MemberRole;
import com.hometools.apps.almacen.domain.model.Membership;
import com.hometools.apps.almacen.domain.model.PersonInvitation;
import com.hometools.apps.almacen.domain.model.PersonKey;
import com.hometools.apps.almacen.domain.model.Space;
import com.hometools.apps.almacen.domain.port.PersonInvitationRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/** Invitar a una persona de VitaTools eligiéndola. No entra en el espacio hasta que ella acepta. */
@Transactional(readOnly = true)
public class PersonInvitationService {

    /** Una invitación tal como la ve quien la recibe. */
    public record Received(PersonInvitation invitation, Space space) {}

    static final int MAX_PENDING = 20;

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final PersonInvitationRepository invitations;
    private final SpaceRepository spaces;
    private final SpaceAccess access;
    private final Clock clock;

    public PersonInvitationService(PersonInvitationRepository invitations, SpaceRepository spaces, Clock clock) {
        this.invitations = invitations;
        this.spaces = spaces;
        this.access = new SpaceAccess(spaces);
        this.clock = clock;
    }

    /** Las que esperan respuesta. */
    public List<PersonInvitation> pending(UUID spaceId, String userId) {
        access.requireOwner(spaceId, userId);
        return invitations.findBySpace(spaceId).stream().filter(this::isAlive).toList();
    }

    @Transactional
    public PersonInvitation invite(UUID spaceId, PersonKey person, String name, String userId) {
        Membership me = access.requireOwner(spaceId, userId);
        spaces.lock(spaceId);
        Instant now = clock.instant();
        invitations.deleteExpired(now);
        if (spaces.findMembers(spaceId).stream()
                .anyMatch(member -> PersonKey.of(member.userId()).equals(person))) {
            throw new ConflictException("already-member", "Ya forma parte de este espacio");
        }
        List<PersonInvitation> pending = invitations.findBySpace(spaceId);
        if (pending.stream().anyMatch(invitation -> invitation.person().equals(person))) {
            throw new ConflictException("already-invited", "Ya tiene una invitación pendiente");
        }
        if (pending.size() >= MAX_PENDING) {
            throw new ConflictException(
                    "too-many-invitations", "Hay demasiadas invitaciones sin contestar: anula alguna");
        }
        PersonInvitation invitation = new PersonInvitation(
                UUID.randomUUID(), spaceId, person, name, me.member().name(), now.plus(PersonInvitation.VALIDITY));
        invitations.save(invitation);
        AUDIT.info("space.person-invited id={} invitation={} by={}", spaceId, invitation.id(), userId);
        return invitation;
    }

    @Transactional
    public void cancel(UUID spaceId, UUID invitationId, String userId) {
        access.requireOwner(spaceId, userId);
        invitations
                .findById(invitationId)
                .filter(invitation -> invitation.spaceId().equals(spaceId))
                .orElseThrow(PersonInvitationService::gone);
        invitations.delete(invitationId);
        AUDIT.info("space.person-invitation-cancelled id={} invitation={} by={}", spaceId, invitationId, userId);
    }

    /** Las que me han enviado. */
    public List<Received> received(String userId) {
        return invitations.findByPerson(PersonKey.of(userId)).stream()
                .filter(this::isAlive)
                .flatMap(invitation ->
                        spaces.findById(invitation.spaceId()).stream().map(space -> new Received(invitation, space)))
                .toList();
    }

    /** @param memberName cómo quiere que la vean en el espacio */
    @Transactional
    public Membership accept(UUID invitationId, String memberName, String userId) {
        access.requireRoomForAnotherSpace(userId);
        PersonInvitation invitation = requireMine(invitationId, userId);
        UUID spaceId = invitation.spaceId();
        spaces.lock(spaceId);
        if (!invitations.delete(invitationId)) {
            throw gone();
        }
        // Pudo entrar antes con un código: la invitación sobra, pero no es un error.
        if (spaces.findMembership(spaceId, userId).isEmpty()) {
            spaces.saveMember(
                    new Member(UUID.randomUUID(), spaceId, userId, memberName, MemberRole.MEMBER, clock.instant()));
        }
        AUDIT.info("space.joined id={} invitation={} by={}", spaceId, invitationId, userId);
        return access.requireMember(spaceId, userId);
    }

    @Transactional
    public void decline(UUID invitationId, String userId) {
        PersonInvitation invitation = requireMine(invitationId, userId);
        invitations.delete(invitationId);
        AUDIT.info("space.person-invitation-declined id={} invitation={}", invitation.spaceId(), invitationId);
    }

    private PersonInvitation requireMine(UUID invitationId, String userId) {
        return invitations
                .findById(invitationId)
                .filter(invitation -> invitation.person().equals(PersonKey.of(userId)))
                .filter(this::isAlive)
                .orElseThrow(PersonInvitationService::gone);
    }

    private boolean isAlive(PersonInvitation invitation) {
        return invitation.expiresAt().isAfter(clock.instant());
    }

    private static NotFoundException gone() {
        return new NotFoundException("Esa invitación ya no existe o ha caducado");
    }
}
