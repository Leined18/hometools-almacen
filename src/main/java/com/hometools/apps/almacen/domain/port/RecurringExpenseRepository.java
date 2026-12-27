package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.RecurringExpense;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: gastos que se repiten. */
public interface RecurringExpenseRepository {

    void save(RecurringExpense expense);

    /** Primero el próximo en cobrarse. */
    List<RecurringExpense> findBySpace(UUID spaceId);

    /** Su espacio, sin leer el resto: lo demás se lee ya con el espacio bloqueado. */
    Optional<UUID> findSpaceOf(UUID id);

    /** Si queda algún cobro por apuntar hasta ese día, incluido. */
    boolean existsDue(UUID spaceId, LocalDate today);

    /** @param newLocation {@code null} para que pasen a ser comunes */
    void movePlace(UUID spaceId, String location, String newLocation);

    void delete(UUID id);
}
