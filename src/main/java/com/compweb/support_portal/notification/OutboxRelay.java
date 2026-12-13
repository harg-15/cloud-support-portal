package com.compweb.support_portal.notification;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Hands new emails from the outbox to RabbitMQ, once a second. An email is marked QUEUED only after
 * RabbitMQ has confirmed it has the message, so while RabbitMQ is down emails simply wait in the
 * table and go out when it's back.
 */
@Component
public class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

    private static final int BATCH = 100;
    // A queued email this far past its due time was lost by RabbitMQ (e.g. its disk was wiped).
    // Sending it again is safe: the worker skips an email that is already sent.
    private static final Duration LOST_AFTER = Duration.ofMinutes(15);
    private static final long CONFIRM_TIMEOUT_MS = 5_000;

    private final OutboxEmailRepository outbox;
    private final RabbitTemplate rabbit;
    private final AppMailProperties properties;
    private final Clock clock;
    private boolean rabbitDown;

    public OutboxRelay(OutboxEmailRepository outbox, RabbitTemplate rabbit, AppMailProperties properties, Clock clock) {
        this.outbox = outbox;
        this.rabbit = rabbit;
        this.properties = properties;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${app.mail.relay-interval:1s}")
    @Transactional
    public void publishDue() {
        Instant now = clock.instant();
        List<OutboxEmail> due = outbox.lockDue(now.minus(LOST_AFTER), BATCH);
        if (due.isEmpty()) {
            return;
        }
        try {
            // One channel for the batch; waitForConfirmsOrDie throws unless RabbitMQ stored every message
            rabbit.invoke(channel -> {
                for (OutboxEmail email : due) {
                    channel.convertAndSend("", EmailQueues.SEND, email.getId().toString());
                }
                channel.waitForConfirmsOrDie(CONFIRM_TIMEOUT_MS);
                return null;
            });
        } catch (AmqpException ex) {
            // Nothing is marked: the whole batch is tried again next time. Logged once per outage.
            if (!rabbitDown) {
                log.warn("RabbitMQ is unavailable; {} email(s) wait in the outbox until it's back: {}",
                        due.size(), ex.getMessage());
                rabbitDown = true;
            }
            return;
        }
        if (rabbitDown) {
            log.info("RabbitMQ is back; sending the emails that waited");
            rabbitDown = false;
        }
        due.forEach(email -> email.queued(now));
    }

    /** Sent emails are kept for {@code app.mail.keep-sent} (to answer "did it go out?"), then removed. */
    @Scheduled(cron = "0 30 3 * * *", zone = "UTC")
    @Transactional
    public void removeOldSent() {
        int removed = outbox.deleteSentBefore(clock.instant().minus(properties.keepSent()));
        if (removed > 0) {
            log.info("Removed {} sent email(s) older than {}", removed, properties.keepSent());
        }
    }
}
