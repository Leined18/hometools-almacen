package com.hometools.apps.almacen.domain.model;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;

/**
 * El repaso de la semana: unas pocas preguntas sobre lo que nadie toca hace tiempo, para que el inventario siga siendo
 * verdad sin recontarlo entero.
 *
 * @param pending preguntas que faltan por contestar esta semana
 * @param since   cuándo empezó la semana
 */
public record WeeklyCheck(UUID spaceId, String space, int pending, Instant since) {

    public static final int QUESTIONS = 5;

    /** El lunes a medianoche. */
    public static Instant weekStart(Instant now, ZoneId zone) {
        return LocalDate.ofInstant(now, zone)
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                .atStartOfDay(zone)
                .toInstant();
    }
}
