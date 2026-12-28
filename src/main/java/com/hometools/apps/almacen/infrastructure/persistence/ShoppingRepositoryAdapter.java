package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.application.StaleVersionException;
import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import com.hometools.apps.almacen.domain.port.ShoppingRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Component;

/** Adaptador de salida: lista de compras con Spring Data JPA. */
@Component
class ShoppingRepositoryAdapter implements ShoppingRepository {

    private final ShoppingEntryJpaRepository jpa;

    ShoppingRepositoryAdapter(ShoppingEntryJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public List<ShoppingEntry> findBySpace(UUID spaceId) {
        return jpa.findBySpaceIdOrderByCreatedAt(spaceId).stream()
                .map(ShoppingEntryJpaEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<ShoppingEntry> findById(UUID id) {
        return jpa.findById(id).map(ShoppingEntryJpaEntity::toDomain);
    }

    @Override
    public Optional<ShoppingEntry> findByIdForUpdate(UUID id) {
        return jpa.findByIdForUpdate(id).map(ShoppingEntryJpaEntity::toDomain);
    }

    @Override
    public ShoppingEntry save(ShoppingEntry entry) {
        ShoppingEntryJpaEntity entity = jpa.findById(entry.id()).orElseGet(() -> ShoppingEntryJpaEntity.newFrom(entry));
        if (entity.version != entry.version()) {
            throw new StaleVersionException();
        }
        entity.copyFrom(entry);
        try {
            return jpa.saveAndFlush(entity).toDomain();
        } catch (ObjectOptimisticLockingFailureException e) {
            throw new StaleVersionException();
        }
    }

    @Override
    public void delete(UUID id) {
        jpa.deleteEntry(id);
    }

    @Override
    public void deleteAutomatic(UUID itemId) {
        jpa.deleteAutomatic(itemId);
    }

    @Override
    public void movePlace(UUID spaceId, String location, String newLocation) {
        jpa.movePlace(spaceId, location, newLocation);
    }

    @Override
    public void clearCategory(UUID spaceId, String category) {
        jpa.clearCategory(spaceId, category);
    }
}
