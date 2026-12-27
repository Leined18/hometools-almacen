package com.hometools.apps.almacen.infrastructure.persistence;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface RecurringExpenseJpaRepository extends JpaRepository<RecurringExpenseJpaEntity, UUID> {

    List<RecurringExpenseJpaEntity> findBySpaceIdOrderByNextOnAscCreatedAtAsc(UUID spaceId);

    boolean existsBySpaceIdAndNextOnLessThanEqual(UUID spaceId, LocalDate today);

    @Query("select r.spaceId from RecurringExpenseJpaEntity r where r.id = :id")
    Optional<UUID> findSpaceOf(UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update RecurringExpenseJpaEntity r set r.location = :newLocation"
            + " where r.spaceId = :spaceId and r.location = :location")
    void movePlace(UUID spaceId, String location, String newLocation);
}
