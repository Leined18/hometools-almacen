package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Budget;
import com.hometools.apps.almacen.domain.port.BudgetRepository;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Adaptador de salida: el presupuesto actual con Spring Data JPA y los de los meses acabados, que no cambian, con SQL. */
@Component
class BudgetRepositoryAdapter implements BudgetRepository {

    private final BudgetJpaRepository jpa;
    private final JdbcClient jdbc;

    BudgetRepositoryAdapter(BudgetJpaRepository jpa, JdbcClient jdbc) {
        this.jpa = jpa;
        this.jdbc = jdbc;
    }

    @Override
    public Optional<Budget> findBySpace(UUID spaceId) {
        return jpa.findById(spaceId).map(BudgetJpaEntity::toDomain);
    }

    @Override
    public Optional<YearMonth> findMonth(UUID spaceId) {
        return jdbc.sql("SELECT month_start FROM budget WHERE space_id = :space")
                .param("space", spaceId)
                .query((row, n) -> monthOf(row))
                .optional();
    }

    @Override
    public void save(Budget budget) {
        jpa.saveAndFlush(new BudgetJpaEntity(budget));
    }

    @Override
    public void delete(UUID spaceId) {
        jpa.deleteById(spaceId);
    }

    @Override
    public void archive(Budget budget) {
        jdbc.sql("INSERT INTO budget_month (space_id, month_start, amount) VALUES (:space, :month, :amount)")
                .param("space", budget.spaceId())
                .param("month", budget.month().atDay(1))
                .param("amount", budget.amount())
                .update();
        budget.shares()
                .forEach((place, percentage) -> jdbc.sql(
                                "INSERT INTO budget_month_share (space_id, month_start, place_id, percentage)"
                                        + " VALUES (:space, :month, :place, :percentage)")
                        .param("space", budget.spaceId())
                        .param("month", budget.month().atDay(1))
                        .param("place", place)
                        .param("percentage", percentage)
                        .update());
    }

    @Override
    public List<Budget> findPast(UUID spaceId) {
        Map<YearMonth, Map<UUID, Integer>> shares = new HashMap<>();
        jdbc.sql("SELECT month_start, place_id, percentage FROM budget_month_share WHERE space_id = :space")
                .param("space", spaceId)
                .query(row -> {
                    shares.computeIfAbsent(monthOf(row), month -> new HashMap<>())
                            .put(row.getObject("place_id", UUID.class), row.getInt("percentage"));
                });
        return jdbc.sql("SELECT month_start, amount FROM budget_month WHERE space_id = :space ORDER BY month_start")
                .param("space", spaceId)
                .query((row, n) -> {
                    YearMonth month = monthOf(row);
                    return new Budget(
                            spaceId, month, row.getBigDecimal("amount"), shares.getOrDefault(month, Map.of()), true);
                })
                .list();
    }

    private static YearMonth monthOf(ResultSet row) throws SQLException {
        return YearMonth.from(row.getObject("month_start", LocalDate.class));
    }
}
