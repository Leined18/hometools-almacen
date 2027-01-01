package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.domain.model.Expense;
import com.hometools.apps.almacen.domain.model.ExpenseKind;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.MonthSummary;
import com.hometools.apps.almacen.domain.model.MonthSummary.Balance;
import com.hometools.apps.almacen.domain.model.MonthSummary.Share;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/** Lo que entra y sale de la API del presupuesto. */
public final class BudgetDtos {

    private BudgetDtos() {}

    public record BudgetRequest(
            @Schema(description = "Euros al mes", example = "400") @NotNull
            BigDecimal amount,

            @Schema(description = "Reparto opcional. Los lugares que falten gastan de lo común")
            List<@Valid @NotNull ShareRequest> shares) {

        public Map<UUID, Integer> sharesByPlace() {
            return shares == null
                    ? Map.of()
                    : shares.stream()
                            .collect(Collectors.toMap(
                                    ShareRequest::placeId, ShareRequest::percentage, (first, last) -> last));
        }
    }

    public record ShareRequest(
            @NotNull UUID placeId,
            @Schema(example = "60") @NotNull Integer percentage) {}

    @Schema(description = "Las cuentas de un mes, en euros")
    public record BudgetResponse(
            @Schema(example = "2026-12") String month,

            @Schema(description = "Vacío si no hay o no lo había ese mes")
            BigDecimal budget,

            @Schema(description = "false si el mes acaba de empezar y se repite el presupuesto del anterior")
            boolean confirmed,

            @Schema(description = "Lo ahorrado en los meses anteriores, aparte del presupuesto")
            BigDecimal saved,

            @Schema(description = "Todo lo gastado, también los fijos ya cobrados")
            BigDecimal spent,

            @Schema(description = "Gastos fijos del mes, cobrados o no")
            BigDecimal fixed,

            @Schema(description = "Con lo que se cuenta para comida y productos: el presupuesto sin los fijos")
            BigDecimal spendable,

            @Schema(description = "Compras sin importe: no están en lo gastado")
            long unpricedBought,

            @Schema(description = "La parte de los fijos que aún se cobrará")
            BigDecimal upcoming,

            @Schema(description = "Lo que costaría la lista de este mes")
            BigDecimal listed,

            @Schema(description = "Cosas de la lista sin precio: no están en la previsión")
            long unpricedListed,

            @Schema(description = "Lo que queda tras apartar los fijos; negativo si se ha gastado de más")
            BigDecimal available,

            @Schema(description = "Lo que quedaría al comprar toda la lista")
            BigDecimal afterList,

            @Schema(description = "Gasto medio de los tres meses completos anteriores; vacío si aún no hay")
            BigDecimal average,

            @Schema(description = "Lugares con parte propia y, al final, lo común")
            List<ShareResponse> shares,

            @Schema(description = "Gasto por lugar, de más a menos")
            List<PlaceTotalResponse> places) {

        public static BudgetResponse from(MonthSummary s) {
            Balance total = s.balance();
            return new BudgetResponse(
                    s.month().toString(),
                    total.budget(),
                    s.confirmed(),
                    s.saved(),
                    total.spent(),
                    total.fixed(),
                    total.spendable(),
                    s.unpricedBought(),
                    total.upcoming(),
                    total.listed(),
                    s.unpricedListed(),
                    total.available(),
                    total.afterList(),
                    s.average(),
                    s.shares().stream().map(ShareResponse::from).toList(),
                    s.places().stream()
                            .map(p -> new PlaceTotalResponse(p.location(), p.total()))
                            .toList());
        }
    }

    public record ShareResponse(
            @Schema(description = "Vacío en lo común") UUID placeId,
            @Schema(description = "Vacío en lo común") String name,
            int percentage,
            BigDecimal budget,
            BigDecimal spent,
            BigDecimal fixed,
            BigDecimal spendable,
            BigDecimal upcoming,
            BigDecimal listed,
            BigDecimal available,
            BigDecimal afterList,

            @Schema(description = "Lo que ahorró en los meses anteriores")
            BigDecimal saved,

            @Schema(description = "Con lo que cuenta: lo que le queda este mes y lo ahorrado")
            BigDecimal disposable) {

        static ShareResponse from(Share share) {
            Balance b = share.balance();
            return new ShareResponse(
                    share.place() == null ? null : share.place().id(),
                    share.place() == null ? null : share.place().name(),
                    share.percentage(),
                    b.budget(),
                    b.spent(),
                    b.fixed(),
                    b.spendable(),
                    b.upcoming(),
                    b.listed(),
                    b.available(),
                    b.afterList(),
                    share.saved(),
                    share.disposable());
        }
    }

    public record PlaceTotalResponse(
            @Schema(description = "Vacío si no se apuntó ninguno")
            String name,

            BigDecimal total) {}

    public record MerchantResponse(
            @Schema(example = "Mercadona") String name,

            @Schema(description = "Lo gastado; cero si solo hay referencias o compras sin importe")
            BigDecimal total) {}

    public record ExpenseRequest(
            @Schema(example = "Fontanero") @NotBlank @Size(max = Expense.CONCEPT_MAX)
            String concept,

            @NotNull BigDecimal amount,

            @Schema(description = "Lugar al que se carga. Vacío: común") @Size(max = ItemDetails.LOCATION_MAX)
            String location,

            @Schema(description = "Por defecto, hoy") LocalDate spentOn,

            @Schema(description = "OTHER (por defecto) o EXTRA, para caprichos y salidas")
            ExpenseKind kind) {}

    public record ExpenseResponse(
            UUID id,
            String concept,
            BigDecimal amount,
            String location,
            LocalDate spentOn,
            ExpenseKind kind,
            @Schema(description = "Vacío si no tiene tique") UUID receiptId) {

        public static ExpenseResponse from(Expense e) {
            return new ExpenseResponse(
                    e.id(), e.concept(), e.amount(), e.location(), e.spentOn(), e.kind(), e.receiptId());
        }
    }
}
