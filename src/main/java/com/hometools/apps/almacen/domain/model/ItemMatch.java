package com.hometools.apps.almacen.domain.model;

import java.util.List;

/**
 * Resultado del buscador universal.
 *
 * @param matched palabras de la consulta que aparecen en el objeto
 * @param score   proporción de palabras encontradas, de 0 a 1
 */
public record ItemMatch(Item item, Space space, List<String> matched, double score) {}
