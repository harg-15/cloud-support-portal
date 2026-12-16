package com.compweb.support_portal.monitoring;

import com.compweb.support_portal.notification.EmailStatus;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.EnumMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * How many emails are in the outbox, by status. Counted every 30 seconds rather than on every
 * scrape, so Prometheus never puts load on the database. FAILED above zero means someone has to
 * look (see docs/deployment.md, section 5).
 */
@Component
class EmailOutboxGauges {

    private final JdbcTemplate jdbc;
    private final Map<EmailStatus, AtomicLong> counts = new EnumMap<>(EmailStatus.class);

    EmailOutboxGauges(JdbcTemplate jdbc, MeterRegistry registry) {
        this.jdbc = jdbc;
        for (EmailStatus status : EmailStatus.values()) {
            AtomicLong count = new AtomicLong();
            counts.put(status, count);
            Gauge.builder("portal.emails.outbox", count, AtomicLong::get)
                    .description("Emails in the outbox table")
                    .tag("status", status.name())
                    .register(registry);
        }
    }

    @Scheduled(fixedDelay = 30_000, initialDelay = 5_000)
    void refresh() {
        Map<EmailStatus, Long> found = new EnumMap<>(EmailStatus.class);
        jdbc.query("SELECT status, count(*) FROM email_outbox GROUP BY status",
                row -> {
                    found.put(EmailStatus.valueOf(row.getString(1)), row.getLong(2));
                });
        counts.forEach((status, count) -> count.set(found.getOrDefault(status, 0L)));
    }
}
