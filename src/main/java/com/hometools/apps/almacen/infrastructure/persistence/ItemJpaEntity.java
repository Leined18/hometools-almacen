package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.CustomField;
import com.hometools.apps.almacen.domain.model.Expiries;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.PhotoRef;
import com.hometools.apps.almacen.domain.model.SearchText;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "item")
class ItemJpaEntity {

    static final int SEARCH_TEXT_MAX = 12_000;

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false, updatable = false)
    UUID spaceId;

    @Column(name = "item_number", nullable = false, updatable = false)
    int number;

    @Column(nullable = false, length = ItemDetails.NAME_MAX)
    String name;

    @Column(length = ItemDetails.CATEGORY_MAX)
    String category;

    @ElementCollection
    @CollectionTable(name = "item_tag", joinColumns = @JoinColumn(name = "item_id"))
    @Column(name = "name", nullable = false, length = ItemDetails.CATEGORY_MAX)
    Set<String> tags = new HashSet<>();

    @Column(length = ItemDetails.LOCATION_MAX)
    String location;

    @Column(length = ItemDetails.NOTES_MAX)
    String notes;

    @Column(nullable = false)
    int quantity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    MeasureUnit unit;

    @Column(name = "min_quantity")
    Integer minQuantity;

    @Column(precision = 9, scale = 2)
    BigDecimal price;

    /** Copia normalizada para buscar y ordenar (ver {@link Item#searchText()}). */
    @Column(name = "search_text", nullable = false, length = SEARCH_TEXT_MAX)
    String searchText;

    @ElementCollection
    @CollectionTable(name = "item_field_value", joinColumns = @JoinColumn(name = "item_id"))
    @MapKeyColumn(name = "field_id")
    @Column(name = "field_value", nullable = false, length = CustomField.VALUE_MAX)
    Map<UUID, String> customValues = new HashMap<>();

    @ElementCollection
    @CollectionTable(name = "item_expiry", joinColumns = @JoinColumn(name = "item_id"))
    @MapKeyColumn(name = "expires_on")
    @Column(name = "quantity", nullable = false)
    Map<LocalDate, Integer> expiries = new HashMap<>();

    /** La primera de las fechas, para filtrar y ordenar sin mirarlas todas. */
    @Column(name = "next_expiry")
    LocalDate nextExpiry;

    @Column(name = "photo_id")
    UUID photoId;

    @Column(name = "photo_from_catalog", nullable = false)
    boolean photoFromCatalog;

    @Column(name = "created_at", nullable = false, updatable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    /** Cuándo se repasó; solo lo cambia {@link ItemJpaRepository#markChecked}. */
    @Column(name = "checked_at", insertable = false, updatable = false)
    Instant checkedAt;

    @Version
    long version;

    protected ItemJpaEntity() {}

    static ItemJpaEntity newFrom(Item item) {
        ItemJpaEntity entity = new ItemJpaEntity();
        entity.id = item.id();
        entity.spaceId = item.spaceId();
        entity.number = item.number();
        entity.createdAt = item.createdAt();
        return entity;
    }

    void copyFrom(Item item) {
        ItemDetails details = item.details();
        name = details.name();
        category = details.category();
        tags.retainAll(details.tags());
        tags.addAll(details.tags());
        location = details.location();
        notes = details.notes();
        quantity = details.quantity();
        unit = details.unit();
        minQuantity = details.minQuantity();
        price = details.price();
        searchText = item.searchText();
        customValues.keySet().retainAll(details.customValues().keySet());
        customValues.putAll(details.customValues());
        expiries.keySet().retainAll(details.expiries().byDate().keySet());
        expiries.putAll(details.expiries().byDate());
        nextExpiry = details.expiries().next();
        photoId = item.photo() == null ? null : item.photo().id();
        photoFromCatalog = item.photo() != null && item.photo().fromCatalog();
        updatedAt = item.updatedAt();
    }

    Item toDomain() {
        ItemDetails details = new ItemDetails(
                name,
                category,
                location,
                notes,
                quantity,
                unit,
                minQuantity,
                price,
                customValues,
                Expiries.of(expiries),
                SearchText.sorted(tags));
        PhotoRef photo = photoId == null ? null : new PhotoRef(photoId, photoFromCatalog);
        return new Item(id, spaceId, number, details, photo, createdAt, updatedAt, version);
    }
}
