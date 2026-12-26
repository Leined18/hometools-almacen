package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface ReceiptJpaRepository extends JpaRepository<ReceiptJpaEntity, UUID> {

    @Query("select coalesce(sum(r.size), 0L) from ReceiptJpaEntity r where r.spaceId = :spaceId")
    long usedBytes(UUID spaceId);

    /** En SQL y no con la entidad: así no hay que leer el archivo para borrarlo. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from ReceiptJpaEntity r where r.id = :id")
    void remove(UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from ReceiptJpaEntity r where r.id = :id"
            + " and not exists (select 1 from PurchaseJpaEntity p where p.receiptId = :id)"
            + " and not exists (select 1 from ExpenseJpaEntity e where e.receiptId = :id)")
    void removeIfUnused(UUID id);
}
