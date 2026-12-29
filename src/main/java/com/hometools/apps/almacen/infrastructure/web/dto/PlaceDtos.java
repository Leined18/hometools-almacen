package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.Place;
import com.hometools.apps.almacen.domain.model.PlacePicture;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** Lo que entra y sale de la API de lugares. */
public final class PlaceDtos {

    private PlaceDtos() {}

    public record PlaceRequest(
            @Schema(example = "Cocina") @NotBlank @Size(max = ItemDetails.LOCATION_MAX)
            String name,

            @Schema(description = "Su dibujo. Vacío: la caja si es nuevo, o como ya se veía")
            PlacePicture picture,

            @Schema(description = "La foto suya que se enseña. Con dibujo y sin ella, se ve el dibujo")
            UUID photoId) {}

    public record PlaceResponse(
            UUID id,
            String name,
            PlacePicture picture,

            @Schema(description = "La foto que se enseña; vacío si se ve el dibujo")
            UUID photoId,

            @Schema(description = "Todas sus fotos, primero la más antigua")
            List<UUID> photos) {

        public static PlaceResponse from(Place place) {
            return new PlaceResponse(place.id(), place.name(), place.picture(), place.photoId(), place.photos());
        }
    }
}
