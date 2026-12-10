package com.compweb.support_portal.comment;

import java.time.Instant;
import java.util.List;

/**
 * Published when an admin replies to a customer. Like TicketCreatedEvent, it carries copied values
 * and never an entity, because the email is sent on another thread after the transaction closed.
 */
public record CustomerReplyEvent(
        String ticketNo,
        String customerName,
        String email,
        List<String> ccEmails,
        String subject,
        String reply,
        String authorName,
        Instant repliedAt) {

    public CustomerReplyEvent {
        ccEmails = List.copyOf(ccEmails);
    }

    static CustomerReplyEvent from(TicketComment reply) {
        var ticket = reply.getTicket();
        return new CustomerReplyEvent(ticket.getTicketNo(), ticket.getCustomerName(), ticket.getEmail(),
                ticket.ccEmailList(), ticket.getSubject(), reply.getBody(), reply.getAuthor().getName(),
                reply.getCreatedAt());
    }
}
