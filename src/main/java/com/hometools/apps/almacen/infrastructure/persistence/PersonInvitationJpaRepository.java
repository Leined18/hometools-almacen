package com.hometools.apps.almacen.infrastructure.persistence;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface PersonInvitationJpaRepository extends JpaRepository<PersonInvitationJpaEntity, UUID> {

    List<PersonInvitationJpaEntity> findBySpaceIdOrderByExpiresAt(UUID spaceId);

    List<PersonInvitationJpaEntity> findByPersonKeyOrderByExpiresAt(String personKey);

    /** Devuelve 1 solo a quien llega primero. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from PersonInvitationJpaEntity i where i.id = :id")
    int deleteInvitation(UUID id);

    @Modifying
    @Query("delete from PersonInvitationJpaEntity i where i.expiresAt <= :now")
    void deleteExpired(Instant now);
}
