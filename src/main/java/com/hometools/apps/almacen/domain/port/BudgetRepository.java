package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Budget;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: presupuesto mensual de cada espacio, el actual y los de los meses que ya acabaron. */
public interface BudgetRepository {

    Optional<Budget> findBySpace(UUID spaceId);

    /** De qué mes es el actual, sin leerlo entero. */
    Optional<YearMonth> findMonth(UUID spaceId);

    void save(Budget budget);

    /** Quita el actual; los de los meses que ya acabaron se quedan. */
    void delete(UUID spaceId);

    /** Guarda el de un mes que ya acabó. */
    void archive(Budget budget);

    /** Los de los meses que ya acabaron, del más antiguo al más reciente. */
    List<Budget> findPast(UUID spaceId);
}
