package com.hometools.apps.almacen.domain.model;

import java.util.ArrayList;
import java.util.List;

/**
 * Las etiquetas de algo. La principal es su categoría, la que agrupa; las demás solo ayudan a encontrarlo. Cada una sale
 * una vez, sin distinguir tildes ni mayúsculas, y si hay alguna siempre hay una principal.
 *
 * @param main {@code null} si no tiene ninguna
 */
record Labels(String main, List<String> others) {

    /** De sobra para describir una cosa; en el espacio puede haber todas las que se quieran. */
    static final int MAX_OTHERS = 30;

    static Labels of(String category, List<String> tags) {
        List<String> distinct = new ArrayList<>();
        add(distinct, Text.checkLength("category", Text.normalize(category), ItemDetails.CATEGORY_MAX));
        for (String tag : tags == null ? List.<String>of() : tags) {
            add(distinct, Text.checkLength("tags", Text.normalize(tag), ItemDetails.CATEGORY_MAX));
        }
        if (distinct.isEmpty()) {
            return new Labels(null, List.of());
        }
        if (distinct.size() > MAX_OTHERS + 1) {
            throw new DomainValidationException("tags", "Como máximo " + MAX_OTHERS + " etiquetas más");
        }
        return new Labels(distinct.getFirst(), List.copyOf(distinct.subList(1, distinct.size())));
    }

    static List<String> without(List<String> tags, String label) {
        return tags.stream().filter(tag -> !isSame(tag, label)).toList();
    }

    static boolean isSame(String one, String other) {
        return one != null && SearchText.fold(one).equals(SearchText.fold(other).strip());
    }

    private static void add(List<String> labels, String label) {
        if (label != null && labels.stream().noneMatch(known -> isSame(known, label))) {
            labels.add(label);
        }
    }
}
