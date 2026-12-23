package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.CustomField;
import java.util.List;
import java.util.UUID;

/** Puerto de salida: campos propios de cada espacio. */
public interface CustomFieldRepository {

    /** Ordenados por su posición. */
    List<CustomField> findBySpace(UUID spaceId);

    /** @param position los campos se muestran de menor a mayor posición */
    void add(CustomField field, long position);

    void delete(UUID fieldId);
}
