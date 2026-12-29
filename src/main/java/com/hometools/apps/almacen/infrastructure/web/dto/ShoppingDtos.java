package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.application.BoughtReceipt;
import com.hometools.apps.almacen.application.NewShoppingEntry;
import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.BoughtLine;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.ListTemplate;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.Priority;
import com.hometools.apps.almacen.domain.model.Purchase;
import com.hometools.apps.almacen.domain.model.ShoppingDetails;
import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import com.hometools.apps.almacen.domain.model.ShoppingList;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Lo que entra y sale de la API de compras. */
public final class ShoppingDtos {

    private ShoppingDtos() {}

    @Schema(description = "Basta el nombre: lo demás se toma del objeto del almacén que se llame igual, si lo hay")
    public record AddShoppingRequest(
            @Schema(example = "Leche") @NotBlank @Size(max = ItemDetails.NAME_MAX)
            String name,

            @Size(max = ItemDetails.CATEGORY_MAX) String category,
            @Size(max = ItemDetails.LOCATION_MAX) String location,

            @Schema(description = "Unidades, gramos o mililitros. Por defecto, 1 unidad, kilo o litro")
            Integer quantity,

            MeasureUnit unit,

            @Schema(description = "Precio estimado en euros por unidad, kilo o litro")
            BigDecimal price,

            Priority priority,
            LocalDate neededBy,

            @Schema(description = "Para más adelante: no cuenta en la compra del mes")
            Boolean later,

            @Schema(description = "Código de su lista; por defecto, la habitual", example = "GROCERIES")
            String list,

            @Schema(description = "Talla, medidas o modelo", example = "Talla M")
            @Size(max = ShoppingDetails.DETAIL_MAX)
            String detail,

            @Schema(description = "Más etiquetas, además de la categoría")
            List<String> tags) {

        public NewShoppingEntry toNewEntry() {
            return new NewShoppingEntry(
                    name,
                    category,
                    location,
                    quantity,
                    unit,
                    price,
                    priority,
                    neededBy,
                    Boolean.TRUE.equals(later),
                    list,
                    detail,
                    tags);
        }
    }

    public record EditShoppingRequest(
            @NotBlank @Size(max = ItemDetails.NAME_MAX) String name,
            @Size(max = ItemDetails.CATEGORY_MAX) String category,
            @Size(max = ItemDetails.LOCATION_MAX) String location,
            @NotNull Integer quantity,
            @NotNull MeasureUnit unit,
            BigDecimal price,
            Priority priority,
            LocalDate neededBy,
            Boolean later,

            @Schema(description = "Código de su lista; por defecto, la habitual", example = "GROCERIES")
            String list,

            @Schema(description = "Talla, medidas o modelo", example = "Talla M")
            @Size(max = ShoppingDetails.DETAIL_MAX)
            String detail,

            @Schema(description = "Más etiquetas, además de la categoría")
            List<String> tags) {

        public ShoppingDetails toDetails() {
            return new ShoppingDetails(
                    name,
                    category,
                    location,
                    quantity,
                    unit,
                    price,
                    priority,
                    neededBy,
                    Boolean.TRUE.equals(later),
                    list,
                    detail,
                    tags);
        }
    }

    public record NewListRequest(
            @Schema(description = "De cuál propuesta sale. Vacío si es inventada", example = "CLOTHES")
            ListTemplate template,

            @Schema(example = "Ropa") @NotBlank @Size(max = ShoppingList.NAME_MAX)
            String name,

            @Schema(description = "Nombre de un icono de la interfaz", example = "shirt") @NotBlank
            String icon) {}

    public record EditListRequest(
            @NotBlank @Size(max = ShoppingList.NAME_MAX) String name,
            @NotBlank String icon) {}

    public record ListResponse(
            String code,
            String name,
            String icon,

            @Schema(description = "La habitual: ahí va lo que escasea y no se puede borrar")
            boolean usual) {

        public static ListResponse from(ShoppingList list) {
            return new ListResponse(list.code(), list.name(), list.icon(), list.isUsual());
        }
    }

    public record ClearedRequest(
            @Schema(description = "true: quitar de la vista. false: recuperar") @NotNull
            Boolean cleared) {}

    @Schema(description = "Lo que se ha comprado de verdad")
    public record PurchaseRequest(
            @NotNull Integer quantity,

            @Schema(description = "Lo pagado en total, en euros. Sin él, no cambia el precio del objeto")
            BigDecimal total,

            @Schema(description = "Dónde se guarda. Vacío: donde ya estaba, o sin colocar si es nuevo")
            @Size(max = ItemDetails.LOCATION_MAX)
            String location,

            @Schema(description = "Cuándo caduca lo comprado", example = "2027-01-15")
            LocalDate expiresOn) {}

    @Schema(description = "Todo lo que hay en un tique")
    public record RecordPurchasesRequest(
            @Schema(description = "Dónde se compró", example = "Mercadona") @Size(max = Purchase.MERCHANT_MAX)
            String merchant,

            @Schema(description = "Cuándo se compró; por defecto, hoy", example = "2026-12-20")
            LocalDate purchasedOn,

            @Schema(description = "true: cuenta en el presupuesto de ese mes. false: solo queda como referencia")
            @NotNull
            Boolean counted,

            @Schema(description = "Se suma a lo que hay. Por defecto, solo si cuenta en el presupuesto")
            Boolean stocked,

            @NotNull @Size(min = 1, max = BoughtLine.MAX_PER_RECEIPT)
            List<@NotNull @Valid BoughtLineRequest> lines,

            @Schema(description = "Huella SHA-256 del código del tique, en hexadecimal, si se leyó")
            String code) {

        public BoughtReceipt toReceipt() {
            return new BoughtReceipt(
                    merchant, toLines(), purchasedOn, counted, stocked == null ? counted : stocked, code);
        }

        private List<BoughtLine> toLines() {
            return lines.stream()
                    .map(line -> new BoughtLine(
                            line.name(),
                            line.quantity(),
                            line.unit(),
                            line.total(),
                            Boolean.TRUE.equals(line.service()),
                            line.category(),
                            line.location(),
                            line.barcode() == null ? null : new Barcode(line.barcode())))
                    .toList();
        }
    }

    public record BoughtLineRequest(
            @Schema(example = "Leche") @NotBlank @Size(max = ItemDetails.NAME_MAX)
            String name,

            @NotNull @Min(1) @Max(ItemDetails.QUANTITY_MAX) Integer quantity,

            MeasureUnit unit,

            @Schema(description = "Lo pagado por la línea entera, en euros")
            @DecimalMin("0")
            @Digits(integer = 7, fraction = 2)
            BigDecimal total,

            @Schema(description = "Es un servicio, como una reparación: no se guarda en el almacén")
            Boolean service,

            @Schema(description = "Su categoría. Vacía: la que ya tenga") @Size(max = ItemDetails.CATEGORY_MAX)
            String category,

            @Schema(description = "Dónde se guarda. Vacío: donde ya esté, o sin colocar si es nuevo")
            @Size(max = ItemDetails.LOCATION_MAX)
            String location,

            @Schema(description = "Su código de barras: la próxima vez se reconoce", example = "8480000109019")
            String barcode) {}

    public record TotalRequest(
            @Schema(description = "Lo pagado de verdad, en euros; vacío si no se sabe")
            BigDecimal total) {}

    public record ShoppingResponse(
            UUID id,

            @Schema(description = "Objeto del almacén que se repone, si ya existe")
            UUID itemId,

            String name,
            String category,
            @Schema(description = "Las demás etiquetas") List<String> tags,
            String location,
            int quantity,
            MeasureUnit unit,
            BigDecimal price,
            @Schema(description = "Lo que costará en total") BigDecimal estimate,
            Priority priority,
            LocalDate neededBy,
            boolean later,
            String list,
            String detail,

            @Schema(description = "La añadió la app porque quedaba poco")
            boolean automatic,

            Instant createdAt,
            long version) {

        public static ShoppingResponse from(ShoppingEntry entry) {
            ShoppingDetails d = entry.details();
            return new ShoppingResponse(
                    entry.id(),
                    entry.itemId(),
                    d.name(),
                    d.category(),
                    d.tags(),
                    d.location(),
                    d.quantity(),
                    d.unit(),
                    d.price(),
                    d.estimate(),
                    d.priority(),
                    d.neededBy(),
                    d.later(),
                    d.list(),
                    d.detail(),
                    entry.automatic(),
                    entry.createdAt(),
                    entry.version());
        }
    }

    public record PurchaseResponse(
            UUID id,

            @Schema(description = "Vacío si el objeto ya se borró")
            UUID itemId,

            String name,
            String category,
            String location,
            int quantity,
            MeasureUnit unit,
            BigDecimal total,
            Instant purchasedAt,
            @Schema(description = "Vacío si no tiene tique") UUID receiptId,

            @Schema(description = "false si es solo una referencia y no cuenta en el presupuesto")
            boolean counted,

            @Schema(description = "Es un servicio: no tiene objeto")
            boolean service,

            @Schema(description = "El comercio, si se sabe") String merchant) {

        public static PurchaseResponse from(Purchase p) {
            return new PurchaseResponse(
                    p.id(),
                    p.itemId(),
                    p.name(),
                    p.category(),
                    p.location(),
                    p.quantity(),
                    p.unit(),
                    p.total(),
                    p.purchasedAt(),
                    p.receiptId(),
                    p.counted(),
                    p.service(),
                    p.merchant());
        }
    }
}
