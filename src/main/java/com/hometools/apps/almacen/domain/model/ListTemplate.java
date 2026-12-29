package com.hometools.apps.almacen.domain.model;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * Las listas de compras que se proponen. Una casa y una empresa tienen las suyas (ADR-0012); cada espacio empieza con la
 * habitual y añade las que quiera (ADR-0016). Sus textos y las clases que se ofrecen en cada una los pone la interfaz
 * ({@code lists.ts}).
 */
public enum ListTemplate {
    /** De casa: comida y utensilios de cocina. La que rellena sola lo que escasea y la que usa Cocina. */
    GROCERIES(null),
    CLOTHES("Ropa"),
    /** Ya no se ofrece: su papel lo hace la habitual (ADR-0013). */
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

    ListTemplate(String stockCategory, String... others) {
        this.stockCategory = stockCategory;
        this.restocks = Stream.concat(Stream.ofNullable(stockCategory), Stream.of(others))
                .toList();
    }

    /** Categoría con la que entra en el almacén lo que se compra sin clasificar; {@code null} si no se sabe. */
    public String stockCategory() {
        return stockCategory;
    }

    public static ListTemplate usual(SpaceKind kind) {
        return kind == SpaceKind.HOME ? GROCERIES : STOCK;
    }

    public boolean isUsual() {
        return this == GROCERIES || this == STOCK;
    }

    /** El nombre y el icono con los que nace la habitual; las demás los reciben al crearlas. */
    String title() {
        return this == STOCK ? "Mercancía" : "Comida y utensilios";
    }

    String icon() {
        return this == STOCK ? "parcel" : "basket";
    }

    public static Optional<ListTemplate> find(String code) {
        return Arrays.stream(values()).filter(list -> list.name().equals(code)).findFirst();
    }

    /** A cuál va lo que escasea: a la de su categoría o, si no es de ninguna, a la habitual. */
    public static ListTemplate toRestock(String category, SpaceKind kind) {
        ListTemplate usual = usual(kind);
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
