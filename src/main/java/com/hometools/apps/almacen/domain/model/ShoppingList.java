package com.hometools.apps.almacen.domain.model;

import java.util.List;
import java.util.stream.Stream;

/**
 * En qué lista de compras está algo. Una casa y una empresa tienen las suyas (ADR-0012). Las clases que se proponen en
 * cada una las pone la interfaz ({@code lists.ts}).
 */
public enum ShoppingList {
    /** De casa: comida, limpieza e higiene. La que rellena sola lo que escasea y la que usa Cocina. */
    GROCERIES(null),
    CLOTHES("Ropa"),
    KITCHENWARE("Utensilios de cocina"),
    FURNITURE("Muebles"),

    /** De empresa: lo que se vende o se transforma. */
    STOCK(null),
    OFFICE("Oficina", "Papelería", "Tinta y tóner", "Impresos y etiquetas", "Cafetería"),
    CLEANING("Limpieza", "Higiene", "Ropa de trabajo", "Protección", "Botiquín"),
    EQUIPMENT("Equipos", "Herramientas", "Maquinaria", "Informática", "Mobiliario", "Recambios"),

    /** De los dos. */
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
                    case STOCK, CLEANING -> GROCERIES;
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

    /** A cuál va lo que escasea: en una casa, a la de siempre; en una empresa, a la de su categoría. */
    public static ShoppingList toRestock(String category, SpaceKind kind) {
        if (kind == SpaceKind.HOME || category == null) {
            return GROCERIES.in(kind);
        }
        String wanted = SearchText.fold(category).strip();
        return Stream.of(OFFICE, CLEANING, EQUIPMENT)
                .filter(list -> list.restocks.stream().map(SearchText::fold).anyMatch(wanted::equals))
                .findFirst()
                .orElse(STOCK);
    }
}
