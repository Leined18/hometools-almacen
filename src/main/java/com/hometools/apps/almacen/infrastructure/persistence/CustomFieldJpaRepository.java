package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface CustomFieldJpaRepository extends JpaRepository<CustomFieldJpaEntity, UUID> {

    List<CustomFieldJpaEntity> findBySpaceIdOrderByPosition(UUID spaceId);
}
