package com.compweb.support_portal.ticket.dto;

import com.compweb.support_portal.common.validation.ValidEmailList;
import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.ticket.TicketDetails;
import jakarta.validation.constraints.*;

public record CreateTicketRequest(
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
