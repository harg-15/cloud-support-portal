package com.compweb.support_portal.history.dto;

import com.compweb.support_portal.history.TicketEvent;
import com.compweb.support_portal.history.TicketEventType;
import java.time.Instant;

/**
 * One line of a ticket's history. {@code actorName} is null when the customer did it.
 * For STATUS_CHANGED and EDITED, {@code field}, {@code oldValue} and {@code newValue} say what
 * changed; status, priority and complaint type values are the enum names (OPEN, HIGH, ...).
 */
public record TicketEventResponse(
        Long id,
        TicketEventType type,
        String actorName,
        String field,
        String oldValue,
        String newValue,
        Instant createdAt) {

    public static TicketEventResponse of(TicketEvent event) {
        return new TicketEventResponse(event.getId(), event.getType(),
                event.getActor() == null ? null : event.getActor().getName(),
                event.getField(), event.getOldValue(), event.getNewValue(), event.getCreatedAt());
    }
}
