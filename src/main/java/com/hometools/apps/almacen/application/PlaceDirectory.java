package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Place;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Enlaza el lugar que escribe la persona con los del espacio, y crea los que faltan. */
class PlaceDirectory {

    private final PlaceRepository places;
    private final SpaceRepository spaces;

    PlaceDirectory(PlaceRepository places, SpaceRepository spaces) {
        this.places = places;
        this.spaces = spaces;
    }

    /** @return el nombre tal como está guardado, o {@code null} si no se indicó ninguno */
    String resolve(UUID spaceId, String name) {
        if (name == null || name.isBlank()) {
            return null;
        }
        return find(places.findBySpace(spaceId), name)
                .orElseGet(() -> findOrCreate(spaceId, name))
                .name();
    }

    private Place findOrCreate(UUID spaceId, String name) {
        spaces.lock(spaceId);
        List<Place> existing = places.findBySpace(spaceId);
        return find(existing, name).orElseGet(() -> create(spaceId, name, existing));
    }

    Place create(UUID spaceId, String name, List<Place> existing) {
        if (existing.size() >= Place.MAX_PER_SPACE) {
            throw new ConflictException(
                    "too-many-places", "Puedes tener como máximo " + Place.MAX_PER_SPACE + " lugares");
        }
        Place place = new Place(UUID.randomUUID(), spaceId, name);
        places.save(place);
        return place;
    }

    static Optional<Place> find(List<Place> places, String name) {
        return places.stream().filter(place -> place.isNamed(name)).findFirst();
    }
}
