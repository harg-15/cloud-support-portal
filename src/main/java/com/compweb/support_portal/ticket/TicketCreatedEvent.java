package com.compweb.support_portal.ticket;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

/**
 * Published when a ticket is created. Listeners (the emails) run on another thread after the
 * transaction has closed, so this carries plain copied values and never the JPA entity:
 * a detached entity would throw on lazy fields and could change under the listener.
 */
public record TicketCreatedEvent(
        String ticketNo,
        String customerName,
        String email,
        List<String> ccEmails,
        Priority priority,
        ComplaintType complaintType,
        String contactNo,
        String organizationName,
        String cloudUsername,
        String serverNameOrIp,
        String subject,
        String message,
        int attachmentCount,
        Instant createdAt) {

    public TicketCreatedEvent {
        ccEmails = List.copyOf(ccEmails);   // immutable, so no thread can change it later
    }

    /** Copies what the emails need from a freshly saved ticket. */
    static TicketCreatedEvent from(SupportTicket ticket) {
        return new TicketCreatedEvent(
                ticket.getTicketNo(), ticket.getCustomerName(), ticket.getEmail(),
                splitEmails(ticket.getCcEmails()), ticket.getPriority(), ticket.getComplaintType(),
                ticket.getContactNo(), ticket.getOrganizationName(), ticket.getCloudUsername(),
                ticket.getServerNameOrIp(), ticket.getSubject(), ticket.getMessage(),
                ticket.getAttachments().size(), ticket.getCreatedAt());
    }

    // The column holds "a@x.com,b@y.com" (already trimmed and lower-cased by TicketService)
    private static List<String> splitEmails(String ccEmails) {
        if (ccEmails == null || ccEmails.isBlank()) {
            return List.of();
        }
        return Arrays.stream(ccEmails.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }
}
