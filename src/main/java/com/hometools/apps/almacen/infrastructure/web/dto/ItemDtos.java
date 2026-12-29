package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.domain.model.Expiries;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.PhotoRef;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Lo que entra y sale de la API de objetos. */
public final class ItemDtos {

    private ItemDtos() {}

    @Schema(description = "Datos de un objeto para crearlo o modificarlo")
    public record ItemRequest(
            @Schema(example = "Taladro") @NotBlank @Size(max = ItemDetails.NAME_MAX)
            String name,

            @Schema(example = "Herramientas") @Size(max = ItemDetails.CATEGORY_MAX)
            String category,

            @Schema(example = "Garaje, estantería 2") @Size(max = ItemDetails.LOCATION_MAX)
            String location,

            @Size(max = ItemDetails.NOTES_MAX) String notes,
            @Schema(example = "1") @NotNull Integer quantity,

            @Schema(description = "En qué se mide; por defecto, unidades")
            MeasureUnit unit,

            @Schema(description = "Avisa cuando quedan estas unidades o menos", example = "2")
            Integer minQuantity,

            @Schema(description = "Precio en euros por unidad, kilo o litro", example = "89.90")
            BigDecimal price,

            @Schema(description = "Valores de los campos propios, por id de campo")
            Map<UUID, String> customValues,

            @Schema(description = "Cuánto caduca cada día. Sin ellas, el objeto se queda sin fechas")
            List<@Valid ExpiryDto> expiries,

            @Schema(description = "Más etiquetas, además de la categoría", example = "[\"nivel 1\"]")
            List<String> tags) {

        public ItemDetails toDetails() {
            Map<UUID, String> values = new HashMap<>(customValues == null ? Map.of() : customValues);
            values.values().removeIf(value -> value == null);
            return new ItemDetails(
                    name, category, location, notes, quantity, unit, minQuantity, price, values, dates(), tags);
        }

        /** La misma fecha repetida se junta. */
        private Expiries dates() {
            Expiries dates = Expiries.NONE;
            for (ExpiryDto expiry : expiries == null ? List.<ExpiryDto>of() : expiries) {
                dates = dates.plus(expiry.expiresOn(), expiry.quantity());
            }
            return dates;
        }
    }

    public record ExpiryDto(
            @Schema(example = "2027-01-15") @NotNull LocalDate expiresOn,
            @Schema(example = "2") @NotNull Integer quantity) {}

    public record AdjustQuantityRequest(
            @Schema(description = "Unidades que se suman o, en negativo, se restan", example = "-1") @NotNull
            Integer delta) {}

    public record CheckAnswerRequest(
            @Schema(description = "Cuánto queda, en unidades, gramos o mililitros. Vacío: no se sabe", example = "3")
            Integer quantity) {}

    public record ItemResponse(
            UUID id,
            UUID spaceId,

            @Schema(description = "Número corto, único en el espacio")
            int number,

            String name,
            String category,
            @Schema(description = "Las demás etiquetas") List<String> tags,
            String location,
            String notes,
            int quantity,
            MeasureUnit unit,
            Integer minQuantity,
            @Schema(description = "Queda poco") boolean low,
            BigDecimal price,
            Map<UUID, String> customValues,

            @Schema(description = "Cuánto caduca cada día, primero lo más próximo")
            List<ExpiryDto> expiries,

            @Schema(description = "Su foto; vacío si no tiene")
            PhotoRef photo,

            Instant createdAt,
            Instant updatedAt,
            long version) {

        public static ItemResponse from(Item item) {
            ItemDetails d = item.details();
            return new ItemResponse(
                    item.id(),
                    item.spaceId(),
                    item.number(),
                    d.name(),
                    d.category(),
                    d.tags(),
                    d.location(),
                    d.notes(),
                    d.quantity(),
                    d.unit(),
                    d.minQuantity(),
                    d.isLow(),
                    d.price(),
                    d.customValues(),
                    d.expiries().byDate().entrySet().stream()
                            .map(e -> new ExpiryDto(e.getKey(), e.getValue()))
                            .toList(),
                    item.photo(),
                    item.createdAt(),
                    item.updatedAt(),
                    item.version());
        }
    }
}
