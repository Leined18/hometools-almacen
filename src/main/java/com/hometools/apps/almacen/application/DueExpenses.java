package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.RecurringExpense;
import com.hometools.apps.almacen.domain.port.ExpenseRepository;
import com.hometools.apps.almacen.domain.port.RecurringExpenseRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Apunta los gastos recurrentes que ya tocan. Se hace al mirar las cuentas y no con una tarea programada: nunca faltan
 * cobros, aunque el servidor haya estado apagado ese día.
 */
class DueExpenses {

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final RecurringExpenseRepository recurring;
    private final ExpenseRepository expenses;
    private final SpaceRepository spaces;
    private final Clock clock;
    private final ZoneId zone;

    DueExpenses(
            RecurringExpenseRepository recurring,
            ExpenseRepository expenses,
            SpaceRepository spaces,
            Clock clock,
            ZoneId zone) {
        this.recurring = recurring;
        this.expenses = expenses;
        this.spaces = spaces;
        this.clock = clock;
        this.zone = zone;
    }

    LocalDate today() {
        return LocalDate.ofInstant(clock.instant(), zone);
    }

    /** Necesita una transacción de escritura. */
    void record(UUID spaceId) {
        LocalDate today = today();
        if (!recurring.existsDue(spaceId, today)) {
            return;
        }
        // Dos personas mirando a la vez no pueden apuntarlo dos veces: los cobros se leen ya con el bloqueo.
        spaces.lock(spaceId);
        for (RecurringExpense pending : recurring.findBySpace(spaceId)) {
            RecurringExpense next = pending;
            while (next.isDue(today)) {
                UUID id = UUID.randomUUID();
                expenses.save(next.charge(id, clock.instant()));
                AUDIT.info("expense.recurred id={} recurring={} space={}", id, next.id(), spaceId);
                next = next.afterCharge();
            }
            if (next != pending) {
                recurring.save(next);
            }
        }
    }
}
