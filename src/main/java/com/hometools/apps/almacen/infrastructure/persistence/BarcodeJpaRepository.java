package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface BarcodeJpaRepository extends JpaRepository<BarcodeJpaEntity, UUID> {

    Optional<BarcodeJpaEntity> findBySpaceIdAndCode(UUID spaceId, String code);
}
