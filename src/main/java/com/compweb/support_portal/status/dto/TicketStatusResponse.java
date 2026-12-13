package com.compweb.support_portal.status.dto;

import com.compweb.support_portal.ticket.TicketStatus;
import java.time.Instant;
import java.util.List;

/**
 * What a customer may see about their own request: its state and the replies sent to them.
 * Never internal notes, attachments, or who on the team worked on it.
 *
 * @param lastUpdatedAt the later of the last change to the ticket and the last reply
 */
public record TicketStatusResponse(
        String ticketNo,
        String subject,
        TicketStatus status,
        Instant createdAt,
        Instant lastUpdatedAt,
        List<Reply> replies) {

    public record Reply(String body, Instant sentAt) {
    }
}
