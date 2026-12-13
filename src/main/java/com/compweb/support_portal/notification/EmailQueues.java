package com.compweb.support_portal.notification;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.springframework.amqp.core.Declarable;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The RabbitMQ queues for email. Messages carry only the outbox id; the email itself is in the
 * database. Everything is durable and messages are persistent, so a RabbitMQ restart loses nothing.
 *
 * <pre>
 *   email.send ──► EmailWorker ──► SMTP
 *        ▲              │ mail server failed
 *        │              ▼
 *        └── email.retry.30s / .2m / .10m / .1h / .6h   (each holds a message for its delay,
 *                                                         then hands it back to email.send)
 *   email.failed: emails given up after the last retry, to look at in the management UI
 * </pre>
 *
 * Messages are published through the default exchange, straight to a queue by name.
 */
@Configuration
public class EmailQueues {

    public static final String SEND = "email.send";
    public static final String FAILED = "email.failed";

    /** The retry queue for a delay, e.g. "email.retry.2m". The delay is in the name because RabbitMQ
     *  won't change a queue's settings: a new delay is simply a new queue. */
    public static String retry(Duration delay) {
        return "email.retry." + compact(delay);
    }

    @Bean
    Declarables emailQueueDeclarations(AppMailProperties properties) {
        List<Declarable> queues = new ArrayList<>();
        queues.add(QueueBuilder.durable(SEND).build());
        queues.add(QueueBuilder.durable(FAILED).build());
        for (Duration delay : properties.retryDelays()) {
            // No one reads these: a message waits out its TTL, then is "dead-lettered" back to email.send
            Queue queue = QueueBuilder.durable(retry(delay))
                    .ttl(Math.toIntExact(delay.toMillis()))
                    .deadLetterExchange("")
                    .deadLetterRoutingKey(SEND)
                    .build();
            queues.add(queue);
        }
        return new Declarables(queues);
    }

    // 30s, 2m, 1h, 1h30m
    static String compact(Duration delay) {
        if (delay.toSeconds() < 60 || delay.toSecondsPart() != 0) {
            return delay.toSeconds() + "s";
        }
        long hours = delay.toHours();
        int minutes = delay.toMinutesPart();
        if (hours == 0) {
            return minutes + "m";
        }
        return minutes == 0 ? hours + "h" : hours + "h" + minutes + "m";
    }
}
