package com.compweb.support_portal.admin;

import com.compweb.support_portal.admin.dto.AttachmentResponse;
import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import com.compweb.support_portal.admin.dto.TicketSummaryResponse;
import com.compweb.support_portal.attachment.TicketAttachment;
import com.compweb.support_portal.ticket.SupportTicket;

/**
 * Turns entities into the DTOs the admin API returns.
 * Returning DTOs instead of entities means a new column never leaks into the API by accident.
 */
final class AdminTicketMapper {

    private AdminTicketMapper() {
        // only static methods, never instantiated
    }

    static TicketDetailResponse toDetail(SupportTicket ticket) {
        return new TicketDetailResponse(
                ticket.getId(), ticket.getTicketNo(), ticket.getCustomerName(), ticket.getEmail(),
                ticket.getCcEmails(), ticket.getPriority(), ticket.getComplaintType(), ticket.getContactNo(),
                ticket.getOrganizationName(), ticket.getCloudUsername(), ticket.getServerNameOrIp(),
                ticket.getSubject(), ticket.getMessage(),
                ticket.getStatus(), ticket.getStatus().allowedNext(),
                ticket.getAttachments().stream().map(AdminTicketMapper::toAttachment).toList(),
                ticket.getCreatedAt(), ticket.getUpdatedAt());
    }

    static TicketSummaryResponse toSummary(SupportTicket ticket) {
        return new TicketSummaryResponse(
                ticket.getId(), ticket.getTicketNo(), ticket.getCustomerName(), ticket.getEmail(),
                ticket.getSubject(), ticket.getPriority(), ticket.getComplaintType(), ticket.getStatus(),
                ticket.getAttachmentCount(), ticket.getCreatedAt());
    }

    static AttachmentResponse toAttachment(TicketAttachment attachment) {
        return new AttachmentResponse(attachment.getId(), attachment.getOriginalFileName(),
                attachment.getContentType(), attachment.getSizeBytes());
    }
}
