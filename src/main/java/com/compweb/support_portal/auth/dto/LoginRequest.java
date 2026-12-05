package com.compweb.support_portal.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank @Email @Size(max = 255) String email,
        @NotBlank @Size(max = 72) String password) {   // BCrypt ignores anything past 72 bytes

    // Trimmed before validation runs, so " admin@x.in " is accepted like the Admin App's input
    public LoginRequest {
        email = email == null ? null : email.trim();
    }
}
