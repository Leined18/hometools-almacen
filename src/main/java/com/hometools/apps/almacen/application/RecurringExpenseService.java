package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.DomainValidationException;
import com.hometools.apps.almacen.domain.model.RecurringExpense;
import com.hometools.apps.almacen.domain.port.ExpenseRepository;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import com.hometools.apps.almacen.domain.port.RecurringExpenseRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/** Casos de uso de los gastos que se repiten. Como los sueltos, los lleva cualquier miembro. */
@Transactional
public class RecurringExpenseService {

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final RecurringExpenseRepository recurring;
    private final SpaceRepository spaces;
    private final SpaceAccess access;
    private final PlaceDirectory directory;
    private final DueExpenses due;
    private final Clock clock;

    /** @param zone dónde empieza y acaba cada día */
    public RecurringExpenseService(
            RecurringExpenseRepository recurring,
            ExpenseRepository expenses,
            PlaceRepository places,
            SpaceRepository spaces,
            Clock clock,
            ZoneId zone) {
        this.recurring = recurring;
        this.spaces = spaces;
        this.access = new SpaceAccess(spaces);
        this.directory = new PlaceDirectory(places, spaces);
        this.due = new DueExpenses(recurring, expenses, spaces, clock, zone);
        this.clock = clock;
    }

    public List<RecurringExpense> list(UUID spaceId, String userId) {
        access.requireMember(spaceId, userId);
        due.record(spaceId);
        return recurring.findBySpace(spaceId);
    }

    /** @param firstOn puede ser un día ya pasado de este mes: así cuenta también el recibo que ya llegó */
    public RecurringExpense add(
            UUID spaceId,
            String concept,
            BigDecimal amount,
            String location,
            int everyMonths,
            LocalDate firstOn,
            String userId) {
        access.requireMember(spaceId, userId);
        requireBetween(firstOn, due.today().withDayOfMonth(1), "La fecha no puede ser de un mes anterior");
        RecurringExpense expense = new RecurringExpense(
                UUID.randomUUID(),
                spaceId,
                concept,
                amount,
                directory.resolve(spaceId, location),
                everyMonths,
                firstOn.getDayOfMonth(),
                firstOn,
                clock.instant());
        recurring.save(expense);
        AUDIT.info("recurring.added id={} space={} by={}", expense.id(), spaceId, userId);
        return expense;
    }

    /** Vale desde el próximo cobro; lo ya apuntado no cambia. */
    public RecurringExpense update(
            UUID id,
            String concept,
            BigDecimal amount,
            String location,
            int everyMonths,
            LocalDate nextOn,
            String userId) {
        RecurringExpense current = lockCurrent(id, userId);
        requireBetween(nextOn, due.today().plusDays(1), "El próximo cobro tiene que ser a partir de mañana");
        RecurringExpense changed =
                current.changed(concept, amount, directory.resolve(current.spaceId(), location), everyMonths, nextOn);
        recurring.save(changed);
        AUDIT.info("recurring.updated id={} space={} by={}", id, current.spaceId(), userId);
        return changed;
    }

    /** Deja de repetirse; lo ya apuntado se queda. */
    public void delete(UUID id, String userId) {
        RecurringExpense current = lockCurrent(id, userId);
        recurring.delete(id);
        AUDIT.info("recurring.deleted id={} space={} by={}", id, current.spaceId(), userId);
    }

    /** Antes de cambiarlo se apunta lo que ya tocaba, con el importe de entonces. */
    private RecurringExpense lockCurrent(UUID id, String userId) {
        UUID spaceId = recurring
                .findSpaceOf(id)
                .filter(space -> spaces.findMembership(space, userId).isPresent())
                .orElseThrow(RecurringExpenseService::notFound);
        spaces.lock(spaceId);
        due.record(spaceId);
        return recurring.findBySpace(spaceId).stream()
                .filter(expense -> expense.id().equals(id))
                .findFirst()
                .orElseThrow(RecurringExpenseService::notFound);
    }

    /** Como mucho a un año vista: más lejos suele ser una fecha mal escrita. */
    private void requireBetween(LocalDate date, LocalDate earliest, String tooEarly) {
        if (date == null || date.isBefore(earliest)) {
            throw new DomainValidationException("nextOn", tooEarly);
        }
        if (date.isAfter(due.today().plusYears(1))) {
            throw new DomainValidationException("nextOn", "La fecha tiene que ser dentro de un año como mucho");
        }
    }

    private static NotFoundException notFound() {
        return new NotFoundException("Ese gasto recurrente ya no existe");
    }
}
