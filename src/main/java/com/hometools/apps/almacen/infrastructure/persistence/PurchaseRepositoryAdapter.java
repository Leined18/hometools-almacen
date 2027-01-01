package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.MerchantTotal;
import com.hometools.apps.almacen.domain.model.Page;
import com.hometools.apps.almacen.domain.model.Purchase;
import com.hometools.apps.almacen.domain.model.Spending;
import com.hometools.apps.almacen.domain.port.PurchaseRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

/** Adaptador de salida: histórico de compras con Spring Data JPA. */
@Component
class PurchaseRepositoryAdapter implements PurchaseRepository {

    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "purchasedAt", "id");

    private final PurchaseJpaRepository jpa;

    PurchaseRepositoryAdapter(PurchaseJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public void save(Purchase purchase) {
        jpa.saveAndFlush(new PurchaseJpaEntity(purchase));
    }

    @Override
    public Optional<Purchase> findById(UUID id) {
        return jpa.findById(id).map(PurchaseJpaEntity::toDomain);
    }

    @Override
    public List<Spending> spentByPlace(UUID spaceId, Instant from, Instant to) {
        return jpa.spentByPlace(spaceId, from, to);
    }

    @Override
    public List<MerchantTotal> spentByMerchant(UUID spaceId, Instant from, Instant to) {
        return jpa.spentByMerchant(spaceId, from, to);
    }

    @Override
    public void markCleared(UUID id, boolean cleared) {
        jpa.markCleared(id, cleared);
    }

    @Override
    public void markAllCleared(UUID spaceId, boolean cleared) {
        jpa.markAllCleared(spaceId, cleared);
    }

    @Override
    public void movePlace(UUID spaceId, String location, String newLocation) {
        jpa.movePlace(spaceId, location, newLocation);
    }

    @Override
    public Page<Purchase> findBySpace(UUID spaceId, boolean cleared, int page, int size) {
        var result = jpa.findBySpaceIdAndCleared(spaceId, cleared, PageRequest.of(page, size, NEWEST_FIRST));
        return new Page<>(
                result.getContent().stream().map(PurchaseJpaEntity::toDomain).toList(),
                page,
                size,
                result.getTotalElements());
    }

    @Override
    public Optional<Purchase> findLast(UUID itemId) {
        return jpa.findFirstByItemIdOrderByPurchasedAtDesc(itemId).map(PurchaseJpaEntity::toDomain);
    }

    @Override
    public List<Purchase> findByReceiptCode(UUID spaceId, String receiptCode) {
        return jpa.findBySpaceIdAndReceiptCodeOrderByPurchasedAtDesc(spaceId, receiptCode).stream()
                .map(PurchaseJpaEntity::toDomain)
                .toList();
    }
}
