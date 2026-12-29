package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.Place;
import com.hometools.apps.almacen.domain.model.PlacePicture;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.List;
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

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    PlacePicture picture;

    @Column(name = "photo_id")
    UUID photoId;

    protected PlaceJpaEntity() {}

    PlaceJpaEntity(Place place) {
        this.id = place.id();
        this.spaceId = place.spaceId();
        this.name = place.name();
        this.picture = place.picture();
        this.photoId = place.photoId();
    }

    Place toDomain(List<UUID> photos) {
        return new Place(id, spaceId, name, picture, photoId, photos);
    }
}
