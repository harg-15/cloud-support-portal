package com.compweb.support_portal.admin.dto;

import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.ticket.TicketStatus;

import java.time.Instant;

/** One row of the admin ticket list: only what the table shows, so a page stays small. */
public record TicketSummaryResponse(
        Long id, String ticketNo, String customerName, String email, String subject,
        Priority priority, ComplaintType complaintType, TicketStatus status,
        int attachmentCount, Instant createdAt) {
}
