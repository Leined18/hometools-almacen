package com.hometools.apps.almacen.domain.model;

import java.util.List;
import java.util.stream.Stream;

/**
 * En qué lista de compras está algo. Una casa y una empresa tienen las suyas (ADR-0012). Las clases que se proponen en
 * cada una las pone la interfaz ({@code lists.ts}).
 */
public enum ShoppingList {
    /** De casa: comida y utensilios de cocina. La que rellena sola lo que escasea y la que usa Cocina. */
    GROCERIES(null),
    CLOTHES("Ropa"),
    /** Ya no se ofrece: su papel lo hace {@link #GROCERIES} (ADR-0013). */
    KITCHENWARE("Utensilios de cocina"),
    FURNITURE("Muebles"),

    /** De empresa: lo que se vende o se transforma. */
    STOCK(null),
    OFFICE("Oficina", "Papelería", "Tinta y tóner", "Impresos y etiquetas", "Cafetería"),
    EQUIPMENT("Equipos", "Herramientas", "Maquinaria", "Informática", "Mobiliario", "Recambios"),

    /** De los dos: limpieza y hogar en una casa, limpieza y seguridad en una empresa. */
    CLEANING(
            "Limpieza",
            "Higiene personal",
            "Lavandería",
            "Papel y bolsas",
            "Para el hogar",
            "Higiene",
            "Ropa de trabajo",
            "Protección",
            "Botiquín"),
    OTHER(null);

    private final String stockCategory;

    /** Categorías del almacén que se reponen desde esta lista. */
    private final List<String> restocks;

    ShoppingList(String stockCategory, String... others) {
        this.stockCategory = stockCategory;
        this.restocks = Stream.concat(Stream.ofNullable(stockCategory), Stream.of(others))
                .toList();
    }

    /** Categoría con la que entra en el almacén lo que se compra sin clasificar; {@code null} si no se sabe. */
    public String stockCategory() {
        return stockCategory;
    }

    /** Esta, o la que hace su papel si es de la otra clase de espacio. Así nada queda en una lista que no se ve. */
    public ShoppingList in(SpaceKind kind) {
        return kind == SpaceKind.HOME
                ? switch (this) {
                    case STOCK, KITCHENWARE -> GROCERIES;
                    case OFFICE, EQUIPMENT -> OTHER;
                    default -> this;
                }
                : switch (this) {
                    case GROCERIES -> STOCK;
                    case CLOTHES -> CLEANING;
                    case KITCHENWARE, FURNITURE -> EQUIPMENT;
                    default -> this;
                };
    }

    /** A cuál va lo que escasea: a la de su categoría o, si no es de ninguna, a la habitual. */
    public static ShoppingList toRestock(String category, SpaceKind kind) {
        ShoppingList usual = GROCERIES.in(kind);
        if (category == null) {
            return usual;
        }
        String wanted = SearchText.fold(category).strip();
        return (kind == SpaceKind.HOME ? Stream.of(CLEANING) : Stream.of(OFFICE, CLEANING, EQUIPMENT))
                .filter(list -> list.restocks.stream().map(SearchText::fold).anyMatch(wanted::equals))
                .findFirst()
                .orElse(usual);
    }
}
