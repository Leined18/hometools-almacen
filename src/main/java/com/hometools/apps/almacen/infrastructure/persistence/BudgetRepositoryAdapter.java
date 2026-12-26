package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Budget;
import com.hometools.apps.almacen.domain.port.BudgetRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Adaptador de salida: presupuestos con Spring Data JPA. */
@Component
class BudgetRepositoryAdapter implements BudgetRepository {

    private final BudgetJpaRepository jpa;

    BudgetRepositoryAdapter(BudgetJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public Optional<Budget> findBySpace(UUID spaceId) {
        return jpa.findById(spaceId).map(BudgetJpaEntity::toDomain);
    }

    @Override
    public void save(Budget budget) {
        jpa.saveAndFlush(new BudgetJpaEntity(budget));
    }

    @Override
    public void delete(UUID spaceId) {
        jpa.deleteById(spaceId);
    }
}
