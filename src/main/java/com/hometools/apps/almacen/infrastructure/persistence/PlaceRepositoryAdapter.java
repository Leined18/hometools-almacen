package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Place;
import com.hometools.apps.almacen.domain.model.SearchText;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import com.hometools.apps.almacen.infrastructure.persistence.PlacePhotoJpaRepository.PhotoOfPlace;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Adaptador de salida: lugares con Spring Data JPA. Las claves foráneas propagan los cambios de nombre. */
@Component
class PlaceRepositoryAdapter implements PlaceRepository {

    private final PlaceJpaRepository jpa;
    private final PlacePhotoJpaRepository photos;

    PlaceRepositoryAdapter(PlaceJpaRepository jpa, PlacePhotoJpaRepository photos) {
        this.jpa = jpa;
        this.photos = photos;
    }

    @Override
    public List<Place> findBySpace(UUID spaceId) {
        Map<UUID, List<UUID>> photosByPlace = photos.findRefs(spaceId).stream()
                .collect(Collectors.groupingBy(
                        PhotoOfPlace::placeId, Collectors.mapping(PhotoOfPlace::id, Collectors.toList())));
        return jpa.findBySpaceId(spaceId).stream()
                .map(place -> place.toDomain(photosByPlace.getOrDefault(place.id, List.of())))
                .sorted(Comparator.comparing(place -> SearchText.fold(place.name())))
                .toList();
    }

    @Override
    public void save(Place place) {
        jpa.saveAndFlush(new PlaceJpaEntity(place));
    }

    @Override
    public void delete(UUID id) {
        jpa.deleteById(id);
    }
}
