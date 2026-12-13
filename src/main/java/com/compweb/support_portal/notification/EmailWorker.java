package com.compweb.support_portal.notification;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Sends the emails RabbitMQ hands it. When the mail server fails, the email goes to the next retry
 * queue and comes back after that delay; after the last one it is marked FAILED and parked in
 * email.failed. The ticket or reply was saved long before, so a failure never reaches a customer.
 */
@Component
public class EmailWorker {

    private static final Logger log = LoggerFactory.getLogger(EmailWorker.class);

    private final OutboxEmailRepository outbox;
    private final EmailService emails;
    private final RabbitTemplate rabbit;
    private final TransactionTemplate transaction;
    private final List<Duration> retryDelays;
    private final Clock clock;

    public EmailWorker(OutboxEmailRepository outbox, EmailService emails, RabbitTemplate rabbit,
                       TransactionTemplate transaction, AppMailProperties properties, Clock clock) {
        this.outbox = outbox;
        this.emails = emails;
        this.rabbit = rabbit;
        this.transaction = transaction;
        this.retryDelays = properties.retryDelays();
        this.clock = clock;
    }

    // A few at a time: a slow mail server ties up these threads only, never the ones serving requests
    @RabbitListener(queues = EmailQueues.SEND, concurrency = "2-4")
    public void deliver(String id) {
        OutboxEmail email = outbox.findById(Long.parseLong(id)).orElse(null);
        // Already handled: RabbitMQ can deliver a message twice, and the relay re-sends lost ones
        if (email == null || email.finished()) {
            return;
        }
        try {
            emails.send(email);
        } catch (MailException ex) {
            failed(email, reason(ex));
            return;
        }
        transaction.executeWithoutResult(tx -> {
            email.sent(clock.instant());
            outbox.save(email);
        });
        if (email.getAttempts() > 1) {
            log.info("Sent {} email for ticket {} on attempt {}", email.getKind().label(), email.getTicketNo(),
                    email.getAttempts());
        }
    }

    private void failed(OutboxEmail email, String reason) {
        int attempt = email.getAttempts() + 1;
        Instant now = clock.instant();
        // Only the reason is logged: never the customer's message or the reply
        if (attempt <= retryDelays.size()) {
            Duration delay = retryDelays.get(attempt - 1);
            transaction.executeWithoutResult(tx -> {
                email.failed(reason, now.plus(delay));
                outbox.save(email);
            });
            rabbit.convertAndSend("", EmailQueues.retry(delay), email.getId().toString());
            log.warn("Could not send {} email for ticket {} (attempt {}), trying again in {}: {}",
                    email.getKind().label(), email.getTicketNo(), attempt, EmailQueues.compact(delay), reason);
        } else {
            transaction.executeWithoutResult(tx -> {
                email.failed(reason, null);
                outbox.save(email);
            });
            rabbit.convertAndSend("", EmailQueues.FAILED, email.getId().toString());
            log.error("Gave up on {} email for ticket {} after {} attempts: {}",
                    email.getKind().label(), email.getTicketNo(), attempt, reason);
        }
    }

    // Spring's mail exceptions repeat every nested cause over several lines. The deepest cause alone
    // says what went wrong (e.g. "java.net.ConnectException: Connection refused"), kept to one line.
    private static String reason(Throwable ex) {
        return NestedExceptionUtils.getMostSpecificCause(ex).toString().replaceAll("\\s+", " ");
    }
}
