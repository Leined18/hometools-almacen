package com.hometools.apps.almacen.domain.model;

import java.util.List;
import java.util.UUID;

/**
 * Un lugar del espacio donde se guardan cosas: cocina, baño, garaje...
 *
 * @param picture su dibujo
 * @param photoId la foto que se enseña en vez del dibujo; {@code null} para el dibujo
 * @param photos  todas sus fotos, primero la más antigua
 */
public record Place(UUID id, UUID spaceId, String name, PlacePicture picture, UUID photoId, List<UUID> photos) {

    public static final int MAX_PER_SPACE = 100;
    public static final int MAX_PHOTOS = 6;

    public Place {
        name = Text.required("name", name, ItemDetails.LOCATION_MAX);
        picture = picture == null ? PlacePicture.BOX : picture;
        photos = List.copyOf(photos);
        if (photoId != null && !photos.contains(photoId)) {
            throw new DomainValidationException("photoId", "Esa foto ya no está en el lugar");
        }
    }

    /** Recién creado, sin fotos. */
    public Place(UUID id, UUID spaceId, String name) {
        this(id, spaceId, name, PlacePicture.BOX, null, List.of());
    }

    /** «Baño», «baño» y «bano» son el mismo lugar. */
    public boolean isNamed(String other) {
        return SearchText.fold(name).equals(SearchText.fold(other).strip());
    }

    public Place renamed(String newName) {
        return new Place(id, spaceId, newName, picture, photoId, photos);
    }

    /** @param newPhotoId {@code null} para enseñar el dibujo */
    public Place showing(PlacePicture newPicture, UUID newPhotoId) {
        return new Place(id, spaceId, name, newPicture, newPhotoId, photos);
    }
}
