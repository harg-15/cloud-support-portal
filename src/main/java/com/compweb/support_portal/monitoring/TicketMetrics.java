package com.compweb.support_portal.monitoring;

import com.compweb.support_portal.ticket.TicketCreatedEvent;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/** Counts new tickets by type and priority, once they are really saved (a rollback isn't counted). */
@Component
class TicketMetrics {

    private final MeterRegistry registry;

    TicketMetrics(MeterRegistry registry) {
        this.registry = registry;
    }

    @TransactionalEventListener
    void ticketCreated(TicketCreatedEvent ticket) {
        Counter.builder("portal.tickets.received")
                .description("Support requests received")
                .tag("type", ticket.complaintType().name())
                .tag("priority", ticket.priority().name())
                .register(registry)
                .increment();
    }
}
