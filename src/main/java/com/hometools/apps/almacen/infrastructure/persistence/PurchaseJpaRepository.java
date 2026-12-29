package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.MerchantTotal;
import com.hometools.apps.almacen.domain.model.Spending;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface PurchaseJpaRepository extends JpaRepository<PurchaseJpaEntity, UUID> {

    Page<PurchaseJpaEntity> findBySpaceIdAndCleared(UUID spaceId, boolean cleared, Pageable pageable);

    Optional<PurchaseJpaEntity> findFirstByItemIdOrderByPurchasedAtDesc(UUID itemId);

    List<PurchaseJpaEntity> findBySpaceIdAndReceiptCodeOrderByPurchasedAtDesc(UUID spaceId, String receiptCode);

    @Query(
            "select new com.hometools.apps.almacen.domain.model.Spending(p.location, sum(p.total),"
                    + " count(p.id) - count(p.total)) from PurchaseJpaEntity p"
                    + " where p.spaceId = :spaceId and p.counted = true and p.purchasedAt >= :from and p.purchasedAt < :to group by p.location")
    List<Spending> spentByPlace(UUID spaceId, Instant from, Instant to);

    @Query("select new com.hometools.apps.almacen.domain.model.MerchantTotal(p.merchant,"
            + " sum(case when p.counted = true then p.total end)) from PurchaseJpaEntity p"
            + " where p.spaceId = :spaceId and p.merchant is not null and p.purchasedAt >= :from"
            + " and p.purchasedAt < :to group by p.merchant")
    List<MerchantTotal> spentByMerchant(UUID spaceId, Instant from, Instant to);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update PurchaseJpaEntity p set p.cleared = :cleared where p.id = :id")
    void markCleared(UUID id, boolean cleared);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update PurchaseJpaEntity p set p.cleared = :cleared where p.spaceId = :spaceId and p.cleared <> :cleared")
    void markAllCleared(UUID spaceId, boolean cleared);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update PurchaseJpaEntity p set p.location = :newLocation"
            + " where p.spaceId = :spaceId and p.location = :location")
    void movePlace(UUID spaceId, String location, String newLocation);
}
