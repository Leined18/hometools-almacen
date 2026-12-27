package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Member;
import com.hometools.apps.almacen.domain.model.Membership;
import com.hometools.apps.almacen.domain.model.SearchText;
import com.hometools.apps.almacen.domain.model.Space;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Adaptador de salida: espacios, miembros e invitaciones con Spring Data JPA. */
@Component
class SpaceRepositoryAdapter implements SpaceRepository {

    private final SpaceJpaRepository spaces;
    private final MemberJpaRepository members;
    private final InvitationJpaRepository invitations;

    SpaceRepositoryAdapter(
            SpaceJpaRepository spaces, MemberJpaRepository members, InvitationJpaRepository invitations) {
        this.spaces = spaces;
        this.members = members;
        this.invitations = invitations;
    }

    @Override
    public void save(Space space) {
        spaces.saveAndFlush(SpaceJpaEntity.from(space));
    }

    @Override
    public Optional<Space> findById(UUID spaceId) {
        return spaces.findById(spaceId).map(SpaceJpaEntity::toDomain);
    }

    @Override
    public void delete(UUID spaceId) {
        spaces.deleteShopping(spaceId);
        spaces.deleteItems(spaceId);
        spaces.deleteRest(spaceId);
    }

    @Override
    public void lock(UUID spaceId) {
        spaces.lockById(spaceId);
    }

    @Override
    public int nextItemNumber(UUID spaceId) {
        spaces.reserveItemNumber(spaceId);
        return spaces.lastItemNumber(spaceId);
    }

    @Override
    public List<Membership> findMemberships(String userId) {
        Map<UUID, Member> mine = members.findByUserId(userId).stream()
                .map(MemberJpaEntity::toDomain)
                .collect(Collectors.toMap(Member::spaceId, Function.identity()));
        return spaces.findAllById(mine.keySet()).stream()
                .map(space -> new Membership(space.toDomain(), mine.get(space.id)))
                .sorted(Comparator.comparing(
                        membership -> SearchText.fold(membership.space().name())))
                .toList();
    }

    @Override
    public Optional<Membership> findMembership(UUID spaceId, String userId) {
        return members.findBySpaceIdAndUserId(spaceId, userId)
                .flatMap(member ->
                        spaces.findById(spaceId).map(space -> new Membership(space.toDomain(), member.toDomain())));
    }

    @Override
    public List<Member> findMembers(UUID spaceId) {
        return members.findBySpaceIdOrderByJoinedAt(spaceId).stream()
                .map(MemberJpaEntity::toDomain)
                .toList();
    }

    @Override
    public void saveMember(Member member) {
        members.saveAndFlush(MemberJpaEntity.from(member));
    }

    @Override
    public void deleteMember(UUID memberId) {
        members.deleteById(memberId);
    }

    @Override
    public void saveInvitation(String codeHash, UUID spaceId, Instant expiresAt) {
        invitations.save(new InvitationJpaEntity(codeHash, spaceId, expiresAt));
    }

    @Override
    public Optional<UUID> consumeInvitation(String codeHash, Instant now) {
        return invitations
                .findById(codeHash)
                .map(invitation -> invitation.spaceId)
                .filter(spaceId -> invitations.consume(codeHash, now) == 1);
    }

    @Override
    public void deleteExpiredInvitations(Instant now) {
        invitations.deleteExpired(now);
    }
}
