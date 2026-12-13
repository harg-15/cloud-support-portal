package com.compweb.support_portal.status.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Locale;

/**
 * Both are needed: the ticket number alone is easy to guess (it's a date and a counter),
 * the email proves the person asking is the one who sent the request.
 */
public record StatusLookupRequest(
        @NotBlank @Size(max = 20) String ticketNo,
        @NotBlank @Email @Size(max = 255) String email) {

    // People paste numbers with spaces and in lower case; the stored form is CW-20261213-0001
    public StatusLookupRequest {
        ticketNo = ticketNo == null ? null : ticketNo.strip().toUpperCase(Locale.ROOT);
        email = email == null ? null : email.strip();
    }
}
