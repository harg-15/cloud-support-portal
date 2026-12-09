package com.compweb.support_portal.admin.dto;

import com.compweb.support_portal.common.validation.ValidEmailList;
import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.ticket.TicketDetails;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Body of PUT /api/admin/tickets/{id}: the full set of editable fields, with the same rules
 * as when the customer created the ticket. A separate record from CreateTicketRequest because
 * the two may change independently (e.g. an admin-only field later).
 *
 * <p>Not editable here: the ticket number, the status (its own endpoint with lifecycle rules),
 * attachments and timestamps.
 */
public record UpdateTicketRequest(
        @NotBlank @Size(min = 2, max = 100) String customerName,
        @NotBlank @Email @Size(max = 255) String email,
        @ValidEmailList @Size(max = 500) String ccEmails,
        @NotNull Priority priority,
        @NotNull ComplaintType complaintType,
        @NotBlank @Pattern(regexp = "^[+0-9 ]{10,20}$",
                message = "must be 10-20 characters: digits, spaces or +") String contactNo,
        @NotBlank @Size(max = 150) String organizationName,
        @NotBlank @Size(max = 100) String cloudUsername,
        @NotBlank @Size(max = 100) String serverNameOrIp,
        @NotBlank @Size(max = 200) String subject,
        @NotBlank @Size(max = 5000) String message
) implements TicketDetails {}
