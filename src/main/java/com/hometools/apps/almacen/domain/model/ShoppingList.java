package com.hometools.apps.almacen.domain.model;

/** En qué lista de compras está algo. Las clases que se proponen en cada una las pone la interfaz. */
public enum ShoppingList {
    /** Comida, limpieza e higiene: la que rellena sola lo que escasea y la que usa Cocina. */
    GROCERIES(null),
    CLOTHES("Ropa"),
    KITCHENWARE("Utensilios de cocina"),
    FURNITURE("Muebles"),
    OTHER(null);

    private final String stockCategory;

    ShoppingList(String stockCategory) {
        this.stockCategory = stockCategory;
    }

    /** Categoría con la que entra en el almacén lo que se compra sin clasificar; {@code null} si no se sabe. */
    public String stockCategory() {
        return stockCategory;
    }
}
