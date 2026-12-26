package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface PurchaseJpaRepository extends JpaRepository<PurchaseJpaEntity, UUID> {

    Page<PurchaseJpaEntity> findBySpaceId(UUID spaceId, Pageable pageable);

    Optional<PurchaseJpaEntity> findFirstByItemIdOrderByPurchasedAtDesc(UUID itemId);
}
