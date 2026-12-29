package com.hometools.apps.almacen.domain.model;

import java.util.UUID;

/**
 * Una lista de compras de un espacio. La habitual existe siempre: ahí va lo que escasea y lo que no dice dónde.
 *
 * @param code     el de su {@link ListTemplate} o, en las que inventa la persona, un UUID. No cambia
 * @param icon     nombre del icono de la interfaz
 * @param position orden en pantalla, de menor a mayor
 */
public record ShoppingList(UUID spaceId, String code, String name, String icon, int position) {

    public static final int NAME_MAX = 40;

    /** Con más, elegir una cuesta más que buscar en ella. */
    public static final int MAX_PER_SPACE = 12;

    private static final String ICON = "[a-z-]{1,20}";

    public ShoppingList {
        name = Text.required("name", name, NAME_MAX);
        if (icon == null || !icon.matches(ICON)) {
            throw new DomainValidationException("icon", "Elige un icono");
        }
    }

    public static ShoppingList usualOf(UUID spaceId, SpaceKind kind) {
        ListTemplate usual = ListTemplate.usual(kind);
        return new ShoppingList(spaceId, usual.name(), usual.title(), usual.icon(), 0);
    }

    public boolean isUsual() {
        return ListTemplate.find(code).filter(ListTemplate::isUsual).isPresent();
    }

    /** «Ropa» y «ropa» son la misma lista. */
    public boolean isNamed(String other) {
        return SearchText.fold(name).equals(SearchText.fold(other).strip());
    }

    public ShoppingList edited(String newName, String newIcon) {
        return new ShoppingList(spaceId, code, newName, newIcon, position);
    }
}
