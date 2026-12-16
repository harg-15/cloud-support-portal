package com.compweb.support_portal.notification;

import java.net.ConnectException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpConnectException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class OutboxRelayTest {

    private static final Instant NOW = Instant.parse("2026-12-13T10:00:00Z");

    private final OutboxEmailRepository outbox = mock(OutboxEmailRepository.class);
    private final RabbitTemplate rabbit = mock(RabbitTemplate.class);
    private final OutboxRelay relay = new OutboxRelay(outbox, rabbit,
            new AppMailProperties(true, "no-reply@compwebsol.in", "support@compwebsol.in", "", ZoneId.of("Asia/Kolkata"),
                    List.of(Duration.ofSeconds(30)), Duration.ofDays(30)),
            Clock.fixed(NOW, ZoneOffset.UTC));

    private final OutboxEmail email = new OutboxEmail(EmailKind.CUSTOMER_REPLY, "CW-20261213-0001",
            new MailDraft("rahul@customer.com", List.of(), "Reply", "<p>Hello</p>"), NOW.minusSeconds(5));

    @Test
    void leavesEmailsWaitingWhileRabbitIsDown() {
        when(outbox.lockDue(any(), anyInt())).thenReturn(List.of(email));
        when(rabbit.invoke(any())).thenThrow(new AmqpConnectException(new ConnectException("Connection refused")));

        relay.publishDue();

        assertThat(email.getStatus()).isEqualTo(EmailStatus.PENDING);
    }

    @Test
    void marksEmailsQueuedOnceRabbitHasThem() {
        when(outbox.lockDue(any(), anyInt())).thenReturn(List.of(email));

        relay.publishDue();

        assertThat(email.getStatus()).isEqualTo(EmailStatus.QUEUED);
        assertThat(email.getDueAt()).isEqualTo(NOW);
    }

    @Test
    void namesRetryQueuesByTheirDelay() {
        assertThat(EmailQueues.retry(Duration.ofSeconds(30))).isEqualTo("email.retry.30s");
        assertThat(EmailQueues.retry(Duration.ofMinutes(10))).isEqualTo("email.retry.10m");
        assertThat(EmailQueues.retry(Duration.ofHours(6))).isEqualTo("email.retry.6h");
        assertThat(EmailQueues.retry(Duration.ofMinutes(90))).isEqualTo("email.retry.1h30m");
        assertThat(EmailQueues.retry(Duration.ofSeconds(90))).isEqualTo("email.retry.90s");
    }
}
