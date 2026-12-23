package com.hometools.apps.almacen.infrastructure.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface ItemJpaRepository extends JpaRepository<ItemJpaEntity, UUID>, JpaSpecificationExecutor<ItemJpaEntity> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from ItemJpaEntity i where i.id = :id")
    Optional<ItemJpaEntity> findByIdForUpdate(UUID id);

    @Query("select i from ItemJpaEntity i where :fieldId in (select key(v) from i.customValues v)")
    List<ItemJpaEntity> findWithField(UUID fieldId);

    @Query("select distinct i.category from ItemJpaEntity i where i.spaceId = :spaceId and i.category is not null")
    List<String> findCategories(UUID spaceId);

    @Query("select distinct i.location from ItemJpaEntity i where i.spaceId = :spaceId and i.location is not null")
    List<String> findLocations(UUID spaceId);
}
