package com.hometools.apps.almacen.domain.model;

import java.util.UUID;

/** Un lugar del espacio donde se guardan cosas: cocina, baño, garaje... */
public record Place(UUID id, UUID spaceId, String name) {

    public static final int MAX_PER_SPACE = 100;

    public Place {
        name = Text.required("name", name, ItemDetails.LOCATION_MAX);
    }

    /** «Baño», «baño» y «bano» son el mismo lugar. */
    public boolean isNamed(String other) {
        return SearchText.fold(name).equals(SearchText.fold(other).strip());
    }

    public Place renamed(String newName) {
        return new Place(id, spaceId, newName);
    }
}
