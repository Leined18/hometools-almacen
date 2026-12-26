package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Expense;
import com.hometools.apps.almacen.domain.model.Spending;
import com.hometools.apps.almacen.domain.port.ExpenseRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Adaptador de salida: gastos sueltos con Spring Data JPA. */
@Component
class ExpenseRepositoryAdapter implements ExpenseRepository {

    private final ExpenseJpaRepository jpa;

    ExpenseRepositoryAdapter(ExpenseJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public void save(Expense expense) {
        jpa.saveAndFlush(new ExpenseJpaEntity(expense));
    }

    @Override
    public Optional<Expense> findById(UUID id) {
        return jpa.findById(id).map(ExpenseJpaEntity::toDomain);
    }

    @Override
    public List<Expense> findBetween(UUID spaceId, LocalDate from, LocalDate to) {
        return jpa.findBetween(spaceId, from, to).stream()
                .map(ExpenseJpaEntity::toDomain)
                .toList();
    }

    @Override
    public List<Spending> spentByPlace(UUID spaceId, LocalDate from, LocalDate to) {
        return jpa.spentByPlace(spaceId, from, to);
    }

    @Override
    public void movePlace(UUID spaceId, String location, String newLocation) {
        jpa.movePlace(spaceId, location, newLocation);
    }

    @Override
    public void delete(UUID id) {
        jpa.deleteById(id);
    }
}
