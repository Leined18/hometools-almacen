package com.hometools.apps.almacen.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

class ListTemplateTest {

    @Test
    void aHomeRestocksFromItsUsualList() {
        assertEquals(ListTemplate.GROCERIES, ListTemplate.toRestock("Papelería", SpaceKind.HOME));
        assertEquals(ListTemplate.GROCERIES, ListTemplate.toRestock(null, SpaceKind.HOME));
        assertEquals(ListTemplate.CLEANING, ListTemplate.toRestock("higiene personal", SpaceKind.HOME));
    }

    @Test
    void aBusinessRestocksFromTheListOfTheCategory() {
        assertEquals(ListTemplate.STOCK, ListTemplate.toRestock(null, SpaceKind.BUSINESS));
        assertEquals(ListTemplate.OFFICE, ListTemplate.toRestock("oficina", SpaceKind.BUSINESS));
        assertEquals(ListTemplate.CLEANING, ListTemplate.toRestock(" PROTECCION ", SpaceKind.BUSINESS));
        assertNull(ListTemplate.STOCK.stockCategory());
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
                    ListTemplate list = ListTemplate.valueOf(lists.group(1));
                    assertEquals(list, ListTemplate.toRestock(name, SpaceKind.BUSINESS), name);
                    checked++;
                }
            }
        }
        assertTrue(checked > 10, "No se han encontrado las clases en lists.ts");
    }
}
