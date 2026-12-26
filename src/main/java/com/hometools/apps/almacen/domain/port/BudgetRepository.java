package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Budget;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: presupuesto mensual de cada espacio. */
public interface BudgetRepository {

    Optional<Budget> findBySpace(UUID spaceId);

    void save(Budget budget);

    void delete(UUID spaceId);
}
