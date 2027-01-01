package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.application.StaleVersionException;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemFacets;
import com.hometools.apps.almacen.domain.model.ItemSearch;
import com.hometools.apps.almacen.domain.model.Page;
import com.hometools.apps.almacen.domain.model.SearchText;
import com.hometools.apps.almacen.domain.port.ItemRepository;
import com.hometools.apps.almacen.infrastructure.persistence.ItemJpaRepository.PlaceValue;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Component;

/** Adaptador de salida: objetos con Spring Data JPA. */
@Component
class ItemRepositoryAdapter implements ItemRepository {

    private static final Sort BY_NAME = Sort.by("searchText", "number");
    /** Cada categoría junta y, al final, lo que no tiene. */
    private static final Sort BY_CATEGORY =
            Sort.by(Sort.Order.asc("category").nullsLast()).and(BY_NAME);

    private static final Sort BY_EXPIRY = Sort.by("nextExpiry").and(BY_NAME);

    private final ItemJpaRepository jpa;
    private final PlaceJpaRepository places;

    ItemRepositoryAdapter(ItemJpaRepository jpa, PlaceJpaRepository places) {
        this.jpa = jpa;
        this.places = places;
    }

    @Override
    public Item save(Item item) {
        ItemJpaEntity entity = jpa.findById(item.id()).orElseGet(() -> ItemJpaEntity.newFrom(item));
        if (entity.version != item.version()) {
            throw new StaleVersionException();
        }
        entity.copyFrom(item);
        try {
            return jpa.saveAndFlush(entity).toDomain();
        } catch (ObjectOptimisticLockingFailureException e) {
            throw new StaleVersionException();
        }
    }

    @Override
    public Optional<Item> findById(UUID id) {
        return jpa.findById(id).map(ItemJpaEntity::toDomain);
    }

    @Override
    public Optional<Item> findByIdForUpdate(UUID id) {
        return jpa.findByIdForUpdate(id).map(ItemJpaEntity::toDomain);
    }

    @Override
    public Page<Item> search(UUID spaceId, ItemSearch search, LocalDate expiryLimit) {
        var result = jpa.findAll(
                ItemSpecifications.matching(spaceId, search, expiryLimit),
                PageRequest.of(search.page(), search.size(), search.expiring() ? BY_EXPIRY : BY_CATEGORY));
        return new Page<>(toDomain(result.getContent()), search.page(), search.size(), result.getTotalElements());
    }

    @Override
    public List<Item> findMatching(Collection<UUID> spaceIds, List<String> terms, int limit) {
        var result = jpa.findAll(
                ItemSpecifications.inSpaces(spaceIds).and(ItemSpecifications.containingAny(terms)),
                PageRequest.of(0, limit, BY_NAME));
        return toDomain(result.getContent());
    }

    @Override
    public Optional<Item> findByName(UUID spaceId, String name) {
        // El texto de búsqueda empieza por el nombre y un salto de línea (ver Item.searchText).
        String pattern = ItemSpecifications.escapeLike(SearchText.fold(name).strip()) + " \n%";
        return jpa.findLatestLike(spaceId, pattern).map(ItemJpaEntity::toDomain);
    }

    @Override
    public List<Item> findInPlace(UUID spaceId, String location) {
        return toDomain(jpa.findBySpaceIdAndLocation(spaceId, location));
    }

    @Override
    public List<Item> findInCategory(UUID spaceId, String category) {
        return toDomain(jpa.findInCategory(spaceId, category));
    }

    @Override
    public List<Item> findWithField(UUID fieldId) {
        return toDomain(jpa.findWithField(fieldId));
    }

    @Override
    public ItemFacets facets(UUID spaceId, LocalDate expiryLimit) {
        var value = jpa.findStockValue(spaceId);
        return new ItemFacets(
                SearchText.sorted(jpa.findCategories(spaceId)),
                SearchText.sorted(jpa.findTags(spaceId)),
                SearchText.sorted(places.findNames(spaceId)),
                jpa.count(ItemSpecifications.inSpaces(List.of(spaceId)).and(ItemSpecifications.low())),
                jpa.count(ItemSpecifications.inSpaces(List.of(spaceId)).and(ItemSpecifications.expiresBy(expiryLimit))),
                value.getTotal().setScale(2, RoundingMode.HALF_UP),
                value.getUnpriced(),
                jpa.findShelves(spaceId));
    }

    @Override
    public Map<String, BigDecimal> valueByPlace(UUID spaceId) {
        return jpa.findValueByPlace(spaceId).stream()
                .collect(Collectors.toMap(PlaceValue::getLocation, PlaceValue::getTotal));
    }

    @Override
    public List<Item> findUntouchedSince(UUID spaceId, Instant since, int limit) {
        return toDomain(jpa.findUntouchedSince(spaceId, since, Limit.of(limit)));
    }

    @Override
    public long countCheckedSince(UUID spaceId, Instant since) {
        return jpa.countBySpaceIdAndCheckedAtGreaterThanEqual(spaceId, since);
    }

    @Override
    public void markChecked(UUID id, Instant now) {
        jpa.markChecked(id, now);
    }

    @Override
    public void delete(UUID id) {
        jpa.deleteById(id);
    }

    private static List<Item> toDomain(List<ItemJpaEntity> entities) {
        return entities.stream().map(ItemJpaEntity::toDomain).toList();
    }
}
