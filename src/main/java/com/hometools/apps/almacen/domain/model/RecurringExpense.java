package com.hometools.apps.almacen.domain.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Set;
import java.util.UUID;

/**
 * Un gasto que se repite, como el wifi. Cada vez que llega su fecha se apunta un {@link Expense} normal, así que cambiar
 * el importe no altera lo ya pagado.
 *
 * @param location    lugar al que se carga; {@code null} para que sea común
 * @param everyMonths cada cuántos meses se cobra
 * @param chargeDay   día elegido; en los meses más cortos se cobra el último
 * @param nextOn      el próximo cobro, aún sin apuntar
 */
public record RecurringExpense(
        UUID id,
        UUID spaceId,
        String concept,
        BigDecimal amount,
        String location,
        int everyMonths,
        int chargeDay,
        LocalDate nextOn,
        Instant createdAt) {

    private static final Set<Integer> FREQUENCIES = Set.of(1, 2, 3, 6, 12);

    public RecurringExpense {
        concept = Text.required("concept", concept, Expense.CONCEPT_MAX);
        amount = Money.positive("amount", amount);
        location = Text.checkLength("location", Text.normalize(location), ItemDetails.LOCATION_MAX);
        if (!FREQUENCIES.contains(everyMonths)) {
            throw new DomainValidationException("everyMonths", "Elige cada 1, 2, 3, 6 o 12 meses");
        }
        if (nextOn == null) {
            throw new DomainValidationException("nextOn", "Indica una fecha válida");
        }
    }

    public boolean isDue(LocalDate today) {
        return !nextOn.isAfter(today);
    }

    /** El gasto de este cobro. */
    public Expense charge(UUID expenseId, Instant now) {
        return new Expense(expenseId, spaceId, concept, amount, location, nextOn, ExpenseKind.FIXED, now, null);
    }

    /** El mismo gasto a la espera del cobro siguiente. */
    public RecurringExpense afterCharge() {
        YearMonth month = YearMonth.from(nextOn).plusMonths(everyMonths);
        return new RecurringExpense(
                id,
                spaceId,
                concept,
                amount,
                location,
                everyMonths,
                chargeDay,
                month.atDay(Math.min(chargeDay, month.lengthOfMonth())),
                createdAt);
    }

    /** Si la fecha no cambia, conserva el día elegido: puede ser el 31 aunque el próximo cobro sea el 28. */
    public RecurringExpense changed(
            String newConcept, BigDecimal newAmount, String newLocation, int newEveryMonths, LocalDate newNextOn) {
        return new RecurringExpense(
                id,
                spaceId,
                newConcept,
                newAmount,
                newLocation,
                newEveryMonths,
                nextOn.equals(newNextOn) ? chargeDay : newNextOn.getDayOfMonth(),
                newNextOn,
                createdAt);
    }
}
