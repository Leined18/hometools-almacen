package com.hometools.apps.almacen.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class ShoppingListTest {

    @ParameterizedTest
    @EnumSource
    void everyListHasAPlaceInEachKindOfSpace(ShoppingList list) {
        for (SpaceKind kind : SpaceKind.values()) {
            ShoppingList fitting = list.in(kind);
            assertEquals(fitting, fitting.in(kind));
        }
    }

    @Test
    void aHomeRestocksFromItsUsualList() {
        assertEquals(ShoppingList.GROCERIES, ShoppingList.toRestock("Papelería", SpaceKind.HOME));
        assertEquals(ShoppingList.GROCERIES, ShoppingList.toRestock(null, SpaceKind.HOME));
        assertEquals(ShoppingList.CLEANING, ShoppingList.toRestock("higiene personal", SpaceKind.HOME));
    }

    @Test
    void aBusinessRestocksFromTheListOfTheCategory() {
        assertEquals(ShoppingList.STOCK, ShoppingList.toRestock(null, SpaceKind.BUSINESS));
        assertEquals(ShoppingList.OFFICE, ShoppingList.toRestock("oficina", SpaceKind.BUSINESS));
        assertEquals(ShoppingList.CLEANING, ShoppingList.toRestock(" PROTECCION ", SpaceKind.BUSINESS));
        assertNull(ShoppingList.STOCK.stockCategory());
    }

    /** Los nombres están en los dos sitios: si la interfaz cambia uno, aquí se nota. */
    @Test
    void theClassesOfferedAreTheOnesThatRestock() throws Exception {
        String source = Files.readString(Path.of("ui/src/app/lists.ts"));
        var lists = Pattern.compile("id: '(OFFICE|CLEANING|EQUIPMENT)'.*?categories: \\[(.*?)]", Pattern.DOTALL)
                .matcher(source);
        int checked = 0;
        while (lists.find()) {
            for (String name : lists.group(2).replaceAll("[',]\\s*'?", ";").split(";")) {
                if (!name.isBlank()) {
                    ShoppingList list = ShoppingList.valueOf(lists.group(1));
                    assertEquals(list, ShoppingList.toRestock(name, SpaceKind.BUSINESS), name);
                    checked++;
                }
            }
        }
        assertTrue(checked > 10, "No se han encontrado las clases en lists.ts");
    }
}
