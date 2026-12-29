package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.ShoppingList;
import java.util.List;
import java.util.UUID;

/** Puerto de salida: las listas de compras de cada espacio. */
public interface ShoppingListRepository {

    /** En el orden de la pantalla. */
    List<ShoppingList> findBySpace(UUID spaceId);

    void add(ShoppingList list);

    /** Cambia el nombre y el icono. */
    void update(ShoppingList list);

    /** Una lista ocupa el sitio de otra, con todo lo apuntado en ella. */
    void replace(ShoppingList list, ShoppingList replacement);

    /** Lo que haya apuntado pasa a la otra. */
    void delete(ShoppingList list, ShoppingList moveTo);
}
