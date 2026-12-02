package com.compweb.support_portal.ticket;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

@Component
public class TicketNumberGenerator {

    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    private final JdbcTemplate jdbc;

    public TicketNumberGenerator(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public String next() {
        Long n = jdbc.queryForObject("SELECT nextval('ticket_no_seq')", Long.class);
        String date = LocalDate.now(INDIA).format(DateTimeFormatter.BASIC_ISO_DATE);
        return "CW-%s-%04d".formatted(date, n);
    }
}
