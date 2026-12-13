package com.compweb.support_portal.ratelimit;

import java.time.Duration;
import org.springframework.boot.convert.DurationStyle;

/**
 * "At most {@code count} in any {@code period}", written in properties as {@code 5/10m}.
 * Spring finds {@link #valueOf(String)} on its own when binding the settings.
 */
public record Limit(int count, Duration period) {

    public Limit {
        if (count < 1) throw new IllegalArgumentException("A limit needs a count of at least 1, got " + count);
        if (period.isZero() || period.isNegative()) throw new IllegalArgumentException("A limit needs a positive period");
    }

    public static Limit valueOf(String text) {
        String[] parts = text.trim().split("/");
        if (parts.length != 2) {
            throw new IllegalArgumentException("Write a limit as count/period, like 5/10m, not \"" + text + "\"");
        }
        return new Limit(Integer.parseInt(parts[0].trim()), DurationStyle.detectAndParse(parts[1].trim()));
    }

    @Override
    public String toString() {
        return count + "/" + period;
    }
}
