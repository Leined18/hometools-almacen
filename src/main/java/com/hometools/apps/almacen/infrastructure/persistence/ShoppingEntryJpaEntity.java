package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.Priority;
import com.hometools.apps.almacen.domain.model.SearchText;
import com.hometools.apps.almacen.domain.model.ShoppingDetails;
import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import com.hometools.apps.almacen.domain.model.ShoppingList;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "shopping_entry")
class ShoppingEntryJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false, updatable = false)
    UUID spaceId;

    @Column(name = "item_id")
    UUID itemId;

    @Column(nullable = false, length = ItemDetails.NAME_MAX)
    String name;

    @Column(length = ItemDetails.CATEGORY_MAX)
    String category;

    @ElementCollection
    @CollectionTable(name = "shopping_entry_tag", joinColumns = @JoinColumn(name = "entry_id"))
    @Column(name = "name", nullable = false, length = ItemDetails.CATEGORY_MAX)
    Set<String> tags = new HashSet<>();

    @Column(length = ItemDetails.LOCATION_MAX)
    String location;

    @Column(nullable = false)
    int quantity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    MeasureUnit unit;

    @Column(precision = 9, scale = 2)
    BigDecimal price;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    Priority priority;

    @Column(name = "needed_by")
    LocalDate neededBy;

    @Column(nullable = false)
    boolean later;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    ShoppingList list;

    @Column(length = ShoppingDetails.DETAIL_MAX)
    String detail;

    @Column(nullable = false)
    boolean automatic;

    @Column(name = "created_at", nullable = false, updatable = false)
    Instant createdAt;

    @Version
    long version;

    protected ShoppingEntryJpaEntity() {}

    static ShoppingEntryJpaEntity newFrom(ShoppingEntry entry) {
        ShoppingEntryJpaEntity entity = new ShoppingEntryJpaEntity();
        entity.id = entry.id();
        entity.spaceId = entry.spaceId();
        entity.createdAt = entry.createdAt();
        return entity;
    }

    void copyFrom(ShoppingEntry entry) {
        ShoppingDetails details = entry.details();
        itemId = entry.itemId();
        name = details.name();
        category = details.category();
        tags.retainAll(details.tags());
        tags.addAll(details.tags());
        location = details.location();
        quantity = details.quantity();
        unit = details.unit();
        price = details.price();
        priority = details.priority();
        neededBy = details.neededBy();
        later = details.later();
        list = details.list();
        detail = details.detail();
        automatic = entry.automatic();
    }

    ShoppingEntry toDomain() {
        ShoppingDetails details = new ShoppingDetails(
                name,
                category,
                location,
                quantity,
                unit,
                price,
                priority,
                neededBy,
                later,
                list,
                detail,
                SearchText.sorted(tags));
        return new ShoppingEntry(id, spaceId, itemId, details, automatic, createdAt, version);
    }
}
