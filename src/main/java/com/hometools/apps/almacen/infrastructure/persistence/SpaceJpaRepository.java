package com.hometools.apps.almacen.infrastructure.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface SpaceJpaRepository extends JpaRepository<SpaceJpaEntity, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SpaceJpaEntity s where s.id = :id")
    List<SpaceJpaEntity> lockById(UUID id);

    /** El UPDATE bloquea la fila: dos altas a la vez nunca reciben el mismo número. */
    @Modifying(flushAutomatically = true)
    @Query("update SpaceJpaEntity s set s.lastItemNumber = s.lastItemNumber + 1 where s.id = :id")
    void reserveItemNumber(UUID id);

    @Query("select s.lastItemNumber from SpaceJpaEntity s where s.id = :id")
    int lastItemNumber(UUID id);

    /** En SQL directo: las claves foráneas borran en cascada miembros, invitaciones, campos y objetos. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from space where id = :id", nativeQuery = true)
    void deleteWithContents(UUID id);
}
