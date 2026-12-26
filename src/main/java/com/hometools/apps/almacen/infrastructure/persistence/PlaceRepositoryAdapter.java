package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Place;
import com.hometools.apps.almacen.domain.model.SearchText;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Adaptador de salida: lugares con Spring Data JPA. Las claves foráneas propagan los cambios de nombre. */
@Component
class PlaceRepositoryAdapter implements PlaceRepository {

    private final PlaceJpaRepository jpa;

    PlaceRepositoryAdapter(PlaceJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public List<Place> findBySpace(UUID spaceId) {
        return jpa.findBySpaceId(spaceId).stream()
                .map(PlaceJpaEntity::toDomain)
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
