package com.compweb.support_portal.admin.dto;

import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Body of PUT /api/admin/tickets/{id}: the fields an admin may edit (design doc, section 5.2),
 * with the same rules as when the customer created the ticket.
 *
 * <p>Only these five fields exist here on purpose. The ticket number, the customer's name, email
 * and CC list, organization, cloud username and the original message are the record of what the
 * customer sent, so they can't be changed; any other field in the JSON body is ignored.
 * Status has its own endpoint, because it has lifecycle rules.
 */
public record UpdateTicketRequest(
        @NotNull Priority priority,
        @NotNull ComplaintType complaintType,
        @NotBlank @Size(max = 200) String subject,
        @NotBlank @Pattern(regexp = "^[+0-9 ]{10,20}$",
                message = "must be 10-20 characters: digits, spaces or +") String contactNo,
        @NotBlank @Size(max = 100) String serverNameOrIp
) {}
