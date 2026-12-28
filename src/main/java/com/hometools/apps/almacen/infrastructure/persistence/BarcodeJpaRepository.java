package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface BarcodeJpaRepository extends JpaRepository<BarcodeJpaEntity, UUID> {

    Optional<BarcodeJpaEntity> findBySpaceIdAndCode(UUID spaceId, String code);

    @Query("""
            select b from BarcodeJpaEntity b join ItemJpaEntity i on i.id = b.itemId
            where b.photoTries < :tries and i.photoId is null
            order by b.photoTries, b.id
            """)
    List<BarcodeJpaEntity> findMissingPhotos(int tries, Limit limit);

    @Modifying
    @Query("update BarcodeJpaEntity b set b.photoTries = :tries where b.itemId = :itemId")
    void setTriesOf(UUID itemId, short tries);
}
