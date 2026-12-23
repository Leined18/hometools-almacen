package com.hometools.apps.almacen.infrastructure.persistence;

import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface InvitationJpaRepository extends JpaRepository<InvitationJpaEntity, String> {

    /** Devuelve 1 solo a quien llega primero: así un código no sirve para dos personas. */
    @Modifying
    @Query("delete from InvitationJpaEntity i where i.codeHash = :codeHash and i.expiresAt > :now")
    int consume(String codeHash, Instant now);

    @Modifying
    @Query("delete from InvitationJpaEntity i where i.expiresAt <= :now")
    void deleteExpired(Instant now);
}
