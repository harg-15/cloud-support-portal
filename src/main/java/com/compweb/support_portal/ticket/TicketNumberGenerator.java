package com.compweb.support_portal.ticket;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

@Component
public class TicketNumberGenerator {

    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");

    // Atomic "get next number for today": insert 1 for a new day, otherwise add 1
    private static final String NEXT_NUMBER_SQL = """
            INSERT INTO ticket_daily_counter (counter_date, last_value)
            VALUES (?, 1)
            ON CONFLICT (counter_date)
            DO UPDATE SET last_value = ticket_daily_counter.last_value + 1
            RETURNING last_value
            """;

    private final JdbcTemplate jdbc;

    public TicketNumberGenerator(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Must be called inside a transaction (TicketService.create is @Transactional). */
    public String next() {
        LocalDate today = LocalDate.now(INDIA);
        Integer n = jdbc.queryForObject(NEXT_NUMBER_SQL, Integer.class, today);
        return "CW-%s-%04d".formatted(today.format(DateTimeFormatter.BASIC_ISO_DATE), n);
    }
}
