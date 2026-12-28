package com.hometools.apps.almacen.infrastructure.persistence;

import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface ItemJpaRepository extends JpaRepository<ItemJpaEntity, UUID>, JpaSpecificationExecutor<ItemJpaEntity> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from ItemJpaEntity i where i.id = :id")
    Optional<ItemJpaEntity> findByIdForUpdate(UUID id);

    @Query("select i from ItemJpaEntity i where :fieldId in (select key(v) from i.customValues v)")
    List<ItemJpaEntity> findWithField(UUID fieldId);

    /** Las del almacén y las de la lista de compras: lo que aún no se ha comprado también cuenta. */
    @Query("select i.category from ItemJpaEntity i where i.spaceId = :spaceId and i.category is not null"
            + " union select e.category from ShoppingEntryJpaEntity e"
            + " where e.spaceId = :spaceId and e.category is not null")
    List<String> findCategories(UUID spaceId);

    /** Una fila siempre: lo que vale lo que hay, y cuántos objetos con existencias no tienen precio. */
    @Query("select coalesce(sum(i.price * i.quantity"
            + " / case when i.unit = com.hometools.apps.almacen.domain.model.MeasureUnit.UNIT then 1 else 1000 end), 0)"
            + " as total, coalesce(sum(case when i.price is null and i.quantity > 0 then 1 else 0 end), 0) as unpriced"
            + " from ItemJpaEntity i where i.spaceId = :spaceId")
    StockValue findStockValue(UUID spaceId);

    interface StockValue {
        BigDecimal getTotal();

        long getUnpriced();
    }

    List<ItemJpaEntity> findBySpaceIdAndLocation(UUID spaceId, String location);

    @Query("select i from ItemJpaEntity i where i.spaceId = :spaceId and lower(i.category) = lower(:category)")
    List<ItemJpaEntity> findInCategory(UUID spaceId, String category);

    @Query("select i from ItemJpaEntity i where i.spaceId = :spaceId and i.searchText like :pattern escape '\\'"
            + " order by i.updatedAt desc, i.number desc limit 1")
    Optional<ItemJpaEntity> findLatestLike(UUID spaceId, String pattern);
}
