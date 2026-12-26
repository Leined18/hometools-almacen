package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.Place;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/** Lo que entra y sale de la API de lugares. */
public final class PlaceDtos {

    private PlaceDtos() {}

    public record PlaceRequest(
            @Schema(example = "Cocina") @NotBlank @Size(max = ItemDetails.LOCATION_MAX)
            String name) {}

    public record PlaceResponse(UUID id, String name) {

        public static PlaceResponse from(Place place) {
            return new PlaceResponse(place.id(), place.name());
        }
    }
}
