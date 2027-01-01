package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.ItemSearch;
import com.hometools.apps.almacen.domain.model.SearchText;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.data.jpa.domain.Specification;

/** Traduce las búsquedas del dominio a criterios JPA. */
final class ItemSpecifications {

    private static final char ESCAPE = '\\';

    private ItemSpecifications() {}

    static Specification<ItemJpaEntity> matching(UUID spaceId, ItemSearch search, LocalDate expiryLimit) {
        Specification<ItemJpaEntity> spec = inSpaces(List.of(spaceId));
        if (search.text() != null) {
            for (String word : SearchText.words(search.text())) {
                spec = spec.and(containing(word));
            }
        }
        if (search.category() != null) {
            spec = spec.and(labelled(search.category()));
        }
        if (search.location() != null) {
            spec = spec.and(equalIgnoringCase("location", search.location()));
        }
        if (search.unplaced()) {
            spec = spec.and((root, query, cb) -> cb.isNull(root.get("location")));
        }
        if (search.uncategorized()) {
            spec = spec.and((root, query, cb) -> cb.isNull(root.get("category")));
        }
        if (search.expiring()) {
            spec = spec.and(expiresBy(expiryLimit));
        }
        return search.onlyLow() ? spec.and(low()) : spec;
    }

    static Specification<ItemJpaEntity> inSpaces(Collection<UUID> spaceIds) {
        return (root, query, cb) -> root.get("spaceId").in(spaceIds);
    }

    /** La misma regla que {@code ItemDetails.isLow()}. */
    static Specification<ItemJpaEntity> low() {
        return (root, query, cb) -> cb.lessThanOrEqualTo(root.<Integer>get("quantity"), root.get("minQuantity"));
    }

    static Specification<ItemJpaEntity> expiresBy(LocalDate limit) {
        return (root, query, cb) -> cb.lessThanOrEqualTo(root.<LocalDate>get("nextExpiry"), limit);
    }

    static Specification<ItemJpaEntity> containingAny(List<String> terms) {
        return Specification.anyOf(
                terms.stream().map(ItemSpecifications::containing).toList());
    }

    private static Specification<ItemJpaEntity> containing(String word) {
        return (root, query, cb) -> cb.like(root.get("searchText"), "%" + escapeLike(word) + "%", ESCAPE);
    }

    private static Specification<ItemJpaEntity> equalIgnoringCase(String attribute, String value) {
        return (root, query, cb) -> cb.equal(cb.lower(root.get(attribute)), value.toLowerCase(Locale.ROOT));
    }

    private static Specification<ItemJpaEntity> labelled(String label) {
        return equalIgnoringCase("category", label).or((root, query, cb) -> {
            var tagged = query.subquery(Integer.class);
            var tag = tagged.correlate(root).<ItemJpaEntity, String>join("tags");
            return cb.exists(
                    tagged.select(cb.literal(1)).where(cb.equal(cb.lower(tag), label.toLowerCase(Locale.ROOT))));
        });
    }

    /** Un {@code %} o {@code _} escrito por la persona se busca literalmente. */
    static String escapeLike(String text) {
        return text.replaceAll("[\\\\%_]", "\\\\$0");
    }
}
