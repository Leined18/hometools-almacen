package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Shelf;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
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

    /** Solo las que no son la principal, también las de la lista de compras. */
    @Query("select t from ItemJpaEntity i join i.tags t where i.spaceId = :spaceId"
            + " union select t from ShoppingEntryJpaEntity e join e.tags t where e.spaceId = :spaceId")
    List<String> findTags(UUID spaceId);

    /** Una fila siempre: lo que vale lo que hay, y cuántos objetos con existencias no tienen precio. */
    @Query("select coalesce(sum(i.price * i.quantity"
            + " / case when i.unit = com.hometools.apps.almacen.domain.model.MeasureUnit.UNIT then 1 else 1000 end), 0)"
            + " as total, coalesce(sum(case when i.price is null and i.quantity > 0 then 1 else 0 end), 0) as unpriced"
            + " from ItemJpaEntity i where i.spaceId = :spaceId")
    StockValue findStockValue(UUID spaceId);

    @Query("select i.location as location, sum(i.price * i.quantity"
            + " / case when i.unit = com.hometools.apps.almacen.domain.model.MeasureUnit.UNIT then 1 else 1000 end)"
            + " as total from ItemJpaEntity i where i.spaceId = :spaceId and i.location is not null"
            + " and i.price is not null group by i.location")
    List<PlaceValue> findValueByPlace(UUID spaceId);

    interface PlaceValue {
        String getLocation();

        BigDecimal getTotal();
    }

    interface StockValue {
        BigDecimal getTotal();

        long getUnpriced();
    }

    @Query("select new com.hometools.apps.almacen.domain.model.Shelf(i.location, i.category, count(i))"
            + " from ItemJpaEntity i where i.spaceId = :spaceId group by i.location, i.category")
    List<Shelf> findShelves(UUID spaceId);

    @Query("select i from ItemJpaEntity i where i.spaceId = :spaceId and i.updatedAt < :since"
            + " and (i.checkedAt is null or i.checkedAt < :since)"
            + " order by greatest(i.updatedAt, coalesce(i.checkedAt, i.updatedAt)), i.number")
    List<ItemJpaEntity> findUntouchedSince(UUID spaceId, Instant since, Limit limit);

    long countBySpaceIdAndCheckedAtGreaterThanEqual(UUID spaceId, Instant since);

    @Modifying
    @Query("update ItemJpaEntity i set i.checkedAt = :now where i.id = :id")
    void markChecked(UUID id, Instant now);

    List<ItemJpaEntity> findBySpaceIdAndLocation(UUID spaceId, String location);

    @Query("select i from ItemJpaEntity i where i.spaceId = :spaceId and (lower(i.category) = lower(:category)"
            + " or exists (select 1 from i.tags t where lower(t) = lower(:category)))")
    List<ItemJpaEntity> findInCategory(UUID spaceId, String category);

    @Query("select i from ItemJpaEntity i where i.spaceId = :spaceId and i.searchText like :pattern escape '\\'"
            + " order by i.updatedAt desc, i.number desc limit 1")
    Optional<ItemJpaEntity> findLatestLike(UUID spaceId, String pattern);
}
