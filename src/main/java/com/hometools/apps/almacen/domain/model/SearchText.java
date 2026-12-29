package com.hometools.apps.almacen.domain.model;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Reglas de búsqueda: el texto se compara en minúsculas y sin tildes. La consulta del buscador universal se parte en
 * términos sueltos ("¿dónde están los tornillos del garaje?" → tornillo, garaje).
 */
public final class SearchText {

    /** Más términos no mejoran el resultado y encarecen la consulta. */
    public static final int MAX_TERMS = 8;

    private static final int MIN_TERM_LENGTH = 3;

    /** Palabras que no aportan a la búsqueda. Las de menos de 3 letras ya se descartan por longitud. */
    private static final Set<String> STOPWORDS = Set.of(
            "las",
            "los",
            "del",
            "con",
            "sin",
            "por",
            "para",
            "una",
            "unos",
            "unas",
            "que",
            "hay",
            "como",
            "sobre",
            "entre",
            "esta",
            "este",
            "estan",
            "donde",
            "tengo",
            "guarde",
            "guardado",
            "cuantos",
            "cuantas",
            "queda",
            "quedan",
            "mis");

    private SearchText() {}

    /** Minúsculas y sin tildes ni diéresis: «Jamón» y «jamon» se comparan igual. */
    public static String fold(String text) {
        if (text == null) {
            return "";
        }
        String decomposed = Normalizer.normalize(text, Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
    }

    /** Por orden alfabético. En Java y no en SQL: el de PostgreSQL con tildes depende de cómo se creó la base de datos. */
    public static List<String> sorted(Collection<String> texts) {
        return texts.stream().sorted(Comparator.comparing(SearchText::fold)).toList();
    }

    /** Todas las palabras de un filtro: aquí cuentan también las cortas, como una talla o un número. */
    public static List<String> words(String text) {
        return Arrays.stream(fold(text).strip().split("\\s+"))
                .filter(word -> !word.isEmpty())
                .limit(MAX_TERMS)
                .toList();
    }

    /** Términos de una consulta, ya normalizados, sin repetir y en el orden en que se escribieron. */
    public static List<String> terms(String query) {
        return Arrays.stream(fold(query).split("[^a-z0-9]+"))
                .filter(word -> word.length() >= MIN_TERM_LENGTH)
                .filter(word -> !STOPWORDS.contains(word))
                .map(SearchText::singular)
                .distinct()
                .limit(MAX_TERMS)
                .toList();
    }

    /**
     * Quita el plural más común para que «tornillos» encuentre «tornillo». La comparación es por contenido, así que
     * recortar de más («cables» → «cabl») sigue encontrando «cable».
     */
    static String singular(String word) {
        if (word.length() <= 4 || !word.endsWith("s")) {
            return word;
        }
        boolean consonantBeforeEs = word.endsWith("es") && "aeiou".indexOf(word.charAt(word.length() - 3)) < 0;
        return word.substring(0, word.length() - (consonantBeforeEs ? 2 : 1));
    }
}
