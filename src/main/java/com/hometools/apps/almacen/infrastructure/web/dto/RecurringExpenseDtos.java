package com.hometools.apps.almacen.infrastructure.web.dto;

import com.hometools.apps.almacen.domain.model.Expense;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.RecurringExpense;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Lo que entra y sale de la API de los gastos que se repiten. */
public final class RecurringExpenseDtos {

    private RecurringExpenseDtos() {}

    public record RecurringExpenseRequest(
            @Schema(example = "Wifi") @NotBlank @Size(max = Expense.CONCEPT_MAX)
            String concept,

            @Schema(example = "30") @NotNull BigDecimal amount,

            @Schema(description = "Lugar al que se carga. Vacío: común") @Size(max = ItemDetails.LOCATION_MAX)
            String location,

            @Schema(description = "Cada cuántos meses se cobra: 1, 2, 3, 6 o 12", example = "1") @NotNull
            Integer everyMonths,

            @Schema(description = "Al crearlo, el primer cobro, desde el día 1 de este mes. Al cambiarlo, el próximo")
            @NotNull
            LocalDate nextOn) {}

    public record RecurringExpenseResponse(
            UUID id,
            String concept,
            BigDecimal amount,
            String location,
            int everyMonths,
            @Schema(description = "El próximo cobro") LocalDate nextOn) {

        public static RecurringExpenseResponse from(RecurringExpense e) {
            return new RecurringExpenseResponse(
                    e.id(), e.concept(), e.amount(), e.location(), e.everyMonths(), e.nextOn());
        }
    }
}
