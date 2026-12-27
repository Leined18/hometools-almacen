package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.RecurringExpense;
import com.hometools.apps.almacen.domain.port.RecurringExpenseRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Adaptador de salida: gastos que se repiten con Spring Data JPA. */
@Component
class RecurringExpenseRepositoryAdapter implements RecurringExpenseRepository {

    private final RecurringExpenseJpaRepository jpa;

    RecurringExpenseRepositoryAdapter(RecurringExpenseJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public void save(RecurringExpense expense) {
        jpa.saveAndFlush(new RecurringExpenseJpaEntity(expense));
    }

    @Override
    public List<RecurringExpense> findBySpace(UUID spaceId) {
        return jpa.findBySpaceIdOrderByNextOnAscCreatedAtAsc(spaceId).stream()
                .map(RecurringExpenseJpaEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<UUID> findSpaceOf(UUID id) {
        return jpa.findSpaceOf(id);
    }

    @Override
    public boolean existsDue(UUID spaceId, LocalDate today) {
        return jpa.existsBySpaceIdAndNextOnLessThanEqual(spaceId, today);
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
