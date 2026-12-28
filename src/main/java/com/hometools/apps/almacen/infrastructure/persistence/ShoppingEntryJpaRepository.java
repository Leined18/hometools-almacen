package com.hometools.apps.almacen.infrastructure.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface ShoppingEntryJpaRepository extends JpaRepository<ShoppingEntryJpaEntity, UUID> {

    List<ShoppingEntryJpaEntity> findBySpaceIdOrderByCreatedAt(UUID spaceId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from ShoppingEntryJpaEntity e where e.id = :id")
    Optional<ShoppingEntryJpaEntity> findByIdForUpdate(UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from ShoppingEntryJpaEntity e where e.id = :id")
    int deleteEntry(UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from ShoppingEntryJpaEntity e where e.itemId = :itemId and e.automatic = true")
    void deleteAutomatic(UUID itemId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update versioned ShoppingEntryJpaEntity e set e.location = :newLocation"
            + " where e.spaceId = :spaceId and e.location = :location")
    void movePlace(UUID spaceId, String location, String newLocation);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update versioned ShoppingEntryJpaEntity e set e.category = null"
            + " where e.spaceId = :spaceId and lower(e.category) = lower(:category)")
    void clearCategory(UUID spaceId, String category);
}
