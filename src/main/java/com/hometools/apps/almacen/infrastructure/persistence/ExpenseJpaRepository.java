package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Spending;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface ExpenseJpaRepository extends JpaRepository<ExpenseJpaEntity, UUID> {

    @Query("select e from ExpenseJpaEntity e where e.spaceId = :spaceId and e.spentOn >= :from and e.spentOn < :to"
            + " order by e.spentOn desc, e.createdAt desc")
    List<ExpenseJpaEntity> findBetween(UUID spaceId, LocalDate from, LocalDate to);

    @Query("select new com.hometools.apps.almacen.domain.model.Spending(e.location, sum(e.amount),"
            + " sum(case when e.kind = com.hometools.apps.almacen.domain.model.ExpenseKind.FIXED then e.amount end), 0L)"
            + " from ExpenseJpaEntity e where e.spaceId = :spaceId and e.spentOn >= :from and e.spentOn < :to"
            + " group by e.location")
    List<Spending> spentByPlace(UUID spaceId, LocalDate from, LocalDate to);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update ExpenseJpaEntity e set e.location = :newLocation"
            + " where e.spaceId = :spaceId and e.location = :location")
    void movePlace(UUID spaceId, String location, String newLocation);
}
