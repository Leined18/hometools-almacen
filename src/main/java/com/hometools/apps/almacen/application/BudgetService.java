package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Budget;
import com.hometools.apps.almacen.domain.model.DomainValidationException;
import com.hometools.apps.almacen.domain.model.Expense;
import com.hometools.apps.almacen.domain.model.ExpenseKind;
import com.hometools.apps.almacen.domain.model.MerchantTotal;
import com.hometools.apps.almacen.domain.model.MonthSummary;
import com.hometools.apps.almacen.domain.model.Place;
import com.hometools.apps.almacen.domain.model.RecurringExpense;
import com.hometools.apps.almacen.domain.model.ShoppingDetails;
import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import com.hometools.apps.almacen.domain.model.Spending;
import com.hometools.apps.almacen.domain.port.BudgetRepository;
import com.hometools.apps.almacen.domain.port.ExpenseRepository;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import com.hometools.apps.almacen.domain.port.PurchaseRepository;
import com.hometools.apps.almacen.domain.port.ReceiptRepository;
import com.hometools.apps.almacen.domain.port.RecurringExpenseRepository;
import com.hometools.apps.almacen.domain.port.ShoppingRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/**
 * Casos de uso del presupuesto mensual. Los propietarios lo fijan; cualquier miembro lo ve y apunta gastos. Avisa, nunca
 * impide comprar.
 */
@Transactional(readOnly = true)
public class BudgetService {

    private static final int AVERAGE_MONTHS = 3;

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final BudgetRepository budgets;
    private final ExpenseRepository expenses;
    private final RecurringExpenseRepository recurring;
    private final PurchaseRepository purchases;
    private final ReceiptRepository receipts;
    private final ShoppingRepository shopping;
    private final PlaceRepository places;
    private final SpaceRepository spaces;
    private final SpaceAccess access;
    private final PlaceDirectory directory;
    private final DueExpenses due;
    private final Clock clock;
    private final ZoneId zone;

    /** @param zone dónde empieza y acaba cada mes */
    public BudgetService(
            BudgetRepository budgets,
            ExpenseRepository expenses,
            RecurringExpenseRepository recurring,
            PurchaseRepository purchases,
            ReceiptRepository receipts,
            ShoppingRepository shopping,
            PlaceRepository places,
            SpaceRepository spaces,
            Clock clock,
            ZoneId zone) {
        this.budgets = budgets;
        this.expenses = expenses;
        this.recurring = recurring;
        this.purchases = purchases;
        this.receipts = receipts;
        this.shopping = shopping;
        this.places = places;
        this.spaces = spaces;
        this.access = new SpaceAccess(spaces);
        this.directory = new PlaceDirectory(places, spaces);
        this.due = new DueExpenses(recurring, expenses, spaces, clock, zone);
        this.clock = clock;
        this.zone = zone;
    }

    /**
     * Las cuentas del mes. El presupuesto, la lista y lo que falta por cobrarse solo cuentan en el actual; de los
     * anteriores queda el gasto.
     *
     * @param requested {@code null} para el mes actual
     */
    @Transactional
    public MonthSummary summary(UUID spaceId, YearMonth requested, String userId) {
        access.requireMember(spaceId, userId);
        YearMonth month = monthOrCurrent(requested);
        due.record(spaceId);
        boolean current = month.equals(currentMonth());
        Budget budget = current ? budgets.findBySpace(spaceId).orElse(null) : null;
        List<ShoppingDetails> list = current
                ? shopping.findBySpace(spaceId).stream()
                        .map(ShoppingEntry::details)
                        .filter(details -> !details.later())
                        .toList()
                : List.of();
        List<RecurringExpense> upcoming = current
                ? recurring.findBySpace(spaceId).stream()
                        .filter(expense -> !expense.nextOn().isAfter(month.atEndOfMonth()))
                        .toList()
                : List.of();
        return MonthSummary.of(
                month,
                budget,
                places.findBySpace(spaceId),
                spending(spaceId, month),
                upcoming,
                list,
                average(spaceId, month));
    }

    /**
     * Cuánto se ha gastado en cada comercio, de más a menos.
     *
     * @param requested {@code null} para todas las compras, no solo las de un mes
     */
    public List<MerchantTotal> merchants(UUID spaceId, YearMonth requested, String userId) {
        access.requireMember(spaceId, userId);
        YearMonth month = monthOrCurrent(requested);
        Instant from = requested == null
                ? Instant.EPOCH
                : month.atDay(1).atStartOfDay(zone).toInstant();
        Instant to = month.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant();
        return purchases.spentByMerchant(spaceId, from, to).stream()
                .sorted(Comparator.comparing(MerchantTotal::total).reversed().thenComparing(MerchantTotal::name))
                .toList();
    }

    /** @param shares porcentaje de cada lugar; los que faltan gastan de lo común */
    @Transactional
    public void save(UUID spaceId, BigDecimal amount, Map<UUID, Integer> shares, String userId) {
        access.requireOwner(spaceId, userId);
        spaces.lock(spaceId);
        List<UUID> known = places.findBySpace(spaceId).stream().map(Place::id).toList();
        if (!known.containsAll(shares.keySet())) {
            throw new DomainValidationException("shares", "Uno de los lugares ya no existe");
        }
        budgets.save(new Budget(spaceId, amount, shares));
        AUDIT.info("budget.saved space={} by={}", spaceId, userId);
    }

    /** Deja de haber presupuesto; los gastos siguen apuntados. */
    @Transactional
    public void delete(UUID spaceId, String userId) {
        access.requireOwner(spaceId, userId);
        budgets.delete(spaceId);
        AUDIT.info("budget.deleted space={} by={}", spaceId, userId);
    }

    /** @param requested {@code null} para el mes actual */
    @Transactional
    public List<Expense> expenses(UUID spaceId, YearMonth requested, String userId) {
        access.requireMember(spaceId, userId);
        YearMonth month = monthOrCurrent(requested);
        due.record(spaceId);
        return expenses.findBetween(spaceId, month.atDay(1), month.plusMonths(1).atDay(1));
    }

    /**
     * @param spentOn {@code null} para hoy
     * @param kind    {@code null} si no es un capricho. Los fijos no se apuntan a mano: salen de los que se repiten
     */
    @Transactional
    public Expense addExpense(
            UUID spaceId,
            String concept,
            BigDecimal amount,
            String location,
            LocalDate spentOn,
            ExpenseKind kind,
            String userId) {
        access.requireMember(spaceId, userId);
        LocalDate today = due.today();
        if (spentOn != null && spentOn.isAfter(today)) {
            throw new DomainValidationException("spentOn", "La fecha no puede ser futura");
        }
        if (kind == ExpenseKind.FIXED) {
            throw new DomainValidationException("kind", "Un gasto fijo se apunta como gasto que se repite");
        }
        Expense expense = new Expense(
                UUID.randomUUID(),
                spaceId,
                concept,
                amount,
                directory.resolve(spaceId, location),
                spentOn == null ? today : spentOn,
                kind,
                clock.instant(),
                null);
        expenses.save(expense);
        AUDIT.info("expense.added id={} space={} by={}", expense.id(), spaceId, userId);
        return expense;
    }

    /** Su tique se borra con él, salvo que también sea de otra compra o gasto. */
    @Transactional
    public void deleteExpense(UUID id, String userId) {
        Expense expense = expenses.findById(id)
                .filter(e -> spaces.findMembership(e.spaceId(), userId).isPresent())
                .orElseThrow(() -> new NotFoundException("Ese gasto ya no existe"));
        expenses.delete(id);
        if (expense.receiptId() != null) {
            receipts.deleteIfUnused(expense.receiptId());
        }
        AUDIT.info("expense.deleted id={} space={} by={}", id, expense.spaceId(), userId);
    }

    private BigDecimal average(UUID spaceId, YearMonth month) {
        return MonthSummary.averageOf(Stream.iterate(month.minusMonths(AVERAGE_MONTHS), past -> past.plusMonths(1))
                .limit(AVERAGE_MONTHS)
                .map(past ->
                        spending(spaceId, past).stream().map(Spending::total).reduce(BigDecimal.ZERO, BigDecimal::add))
                .toList());
    }

    private List<Spending> spending(UUID spaceId, YearMonth month) {
        LocalDate from = month.atDay(1);
        LocalDate to = month.plusMonths(1).atDay(1);
        return Stream.concat(
                        purchases
                                .spentByPlace(
                                        spaceId,
                                        from.atStartOfDay(zone).toInstant(),
                                        to.atStartOfDay(zone).toInstant())
                                .stream(),
                        expenses.spentByPlace(spaceId, from, to).stream())
                .toList();
    }

    private YearMonth monthOrCurrent(YearMonth requested) {
        YearMonth current = currentMonth();
        if (requested == null) {
            return current;
        }
        if (requested.isAfter(current) || requested.getYear() < 2000) {
            throw new DomainValidationException("month", "Elige el mes actual o uno anterior");
        }
        return requested;
    }

    private YearMonth currentMonth() {
        return YearMonth.from(clock.instant().atZone(zone));
    }
}
