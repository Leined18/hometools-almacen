package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface PhotoJpaRepository extends JpaRepository<PhotoJpaEntity, UUID> {

    @Query("select coalesce(sum(p.size), 0L) from PhotoJpaEntity p where p.spaceId = :spaceId")
    long usedBytes(UUID spaceId);

    /** En SQL y no con la entidad: así no hay que leer la foto para borrarla. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from PhotoJpaEntity p where p.itemId = :itemId")
    void removeOf(UUID itemId);
}
