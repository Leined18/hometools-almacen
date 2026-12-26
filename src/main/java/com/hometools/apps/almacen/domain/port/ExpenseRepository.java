package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Expense;
import com.hometools.apps.almacen.domain.model.Spending;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: gastos que no vienen de la lista de compras. */
public interface ExpenseRepository {

    void save(Expense expense);

    Optional<Expense> findById(UUID id);

    /**
     * Primero lo más reciente.
     *
     * @param to no incluido
     */
    List<Expense> findBetween(UUID spaceId, LocalDate from, LocalDate to);

    /** @param to no incluido */
    List<Spending> spentByPlace(UUID spaceId, LocalDate from, LocalDate to);

    void movePlace(UUID spaceId, String location, String newLocation);

    void delete(UUID id);
}
