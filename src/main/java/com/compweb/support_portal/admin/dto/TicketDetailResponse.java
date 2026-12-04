package com.compweb.support_portal.admin.dto;

import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.ticket.TicketStatus;

import java.time.Instant;
import java.util.List;
import java.util.Set;

/**
 * Everything the admin app shows on the ticket detail page.
 * allowedNextStatuses lets the app offer only the status changes the server will accept.
 */
public record TicketDetailResponse(
        Long id, String ticketNo, String customerName, String email, String ccEmails,
        Priority priority, ComplaintType complaintType, String contactNo,
        String organizationName, String cloudUsername, String serverNameOrIp,
        String subject, String message,
        TicketStatus status, Set<TicketStatus> allowedNextStatuses,
        List<AttachmentResponse> attachments,
        Instant createdAt, Instant updatedAt) {
}
