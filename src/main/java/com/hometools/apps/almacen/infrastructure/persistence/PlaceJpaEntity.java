package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.Place;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "place")
class PlaceJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false, updatable = false)
    UUID spaceId;

    @Column(nullable = false, length = ItemDetails.LOCATION_MAX)
    String name;

    protected PlaceJpaEntity() {}

    PlaceJpaEntity(Place place) {
        this.id = place.id();
        this.spaceId = place.spaceId();
        this.name = place.name();
    }

    Place toDomain() {
        return new Place(id, spaceId, name);
    }
}
