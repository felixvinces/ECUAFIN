package com.ecuafin.finanzas;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

/** Reglas de los avisos, sin dependencias de Android para poder probarlas. */
final class Reminders {
    private Reminders() {
    }

    /** Texto del aviso para hoy, o null si hoy no toca avisar. */
    static String when(LocalDate today, LocalDate due, int before, boolean late) {
        long d = ChronoUnit.DAYS.between(today, due);
        if (d < 0) {
            long n = -d;
            if (!late || !(n == 1 || n == 3 || n % 7 == 0)) return null;
            return n == 1 ? "Venció ayer" : "Venció hace " + n + " días";
        }
        if (d > before) return null;
        return d == 0 ? "Vence hoy" : d == 1 ? "Vence mañana" : "Vence en " + d + " días";
    }

    /** Próximo momento a la hora elegida, siempre en el futuro. */
    static long next(ZonedDateTime now, LocalTime at) {
        ZoneId z = now.getZone();
        ZonedDateTime n = ZonedDateTime.of(now.toLocalDate(), at, z);
        if (!n.isAfter(now)) n = ZonedDateTime.of(now.toLocalDate().plusDays(1), at, z);
        return n.toInstant().toEpochMilli();
    }

    static LocalTime time(String s) {
        try {
            return LocalTime.parse(s);
        } catch (RuntimeException e) {
            return LocalTime.of(9, 0);
        }
    }
}
