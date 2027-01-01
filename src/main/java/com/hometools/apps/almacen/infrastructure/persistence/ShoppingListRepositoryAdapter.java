package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.ShoppingList;
import com.hometools.apps.almacen.domain.port.ShoppingListRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Adaptador de salida: listas de compras con SQL. La clave foránea propaga los cambios de código. */
@Component
class ShoppingListRepositoryAdapter implements ShoppingListRepository {

    private final JdbcClient jdbc;

    ShoppingListRepositoryAdapter(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<ShoppingList> findBySpace(UUID spaceId) {
        return jdbc.sql("SELECT * FROM shopping_list WHERE space_id = :space ORDER BY position, name")
                .param("space", spaceId)
                .query((row, n) -> new ShoppingList(
                        spaceId,
                        row.getString("code"),
                        row.getString("name"),
                        row.getString("icon"),
                        row.getInt("position")))
                .list();
    }

    @Override
    public void add(ShoppingList list) {
        jdbc.sql("INSERT INTO shopping_list (space_id, code, name, icon, position)"
                        + " VALUES (:space, :code, :name, :icon, :position)")
                .param("space", list.spaceId())
                .param("code", list.code())
                .param("name", list.name())
                .param("icon", list.icon())
                .param("position", list.position())
                .update();
    }

    @Override
    public void update(ShoppingList list) {
        replace(list, list);
    }

    @Override
    public void replace(ShoppingList list, ShoppingList replacement) {
        jdbc.sql("UPDATE shopping_list SET code = :newCode, name = :name, icon = :icon"
                        + " WHERE space_id = :space AND code = :code")
                .param("newCode", replacement.code())
                .param("name", replacement.name())
                .param("icon", replacement.icon())
                .param("space", list.spaceId())
                .param("code", list.code())
                .update();
    }

    @Override
    public void delete(ShoppingList list, ShoppingList moveTo) {
        jdbc.sql("UPDATE shopping_entry SET list = :target, version = version + 1"
                        + " WHERE space_id = :space AND list = :code")
                .param("target", moveTo.code())
                .param("space", list.spaceId())
                .param("code", list.code())
                .update();
        jdbc.sql("DELETE FROM shopping_list WHERE space_id = :space AND code = :code")
                .param("space", list.spaceId())
                .param("code", list.code())
                .update();
    }
}
