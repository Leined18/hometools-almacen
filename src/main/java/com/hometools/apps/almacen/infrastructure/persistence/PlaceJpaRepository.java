package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface PlaceJpaRepository extends JpaRepository<PlaceJpaEntity, UUID> {

    List<PlaceJpaEntity> findBySpaceId(UUID spaceId);

    @Query("select p.name from PlaceJpaEntity p where p.spaceId = :spaceId")
    List<String> findNames(UUID spaceId);
}
