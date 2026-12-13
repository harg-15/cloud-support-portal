package com.compweb.support_portal.team.dto;

import com.compweb.support_portal.auth.AdminRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A new team member. Their first password is generated, shown once, and must be replaced at first login. */
public record CreateMemberRequest(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Email @Size(max = 255) String email,
        @NotNull AdminRole role) {

    public CreateMemberRequest {
        name = name == null ? null : name.trim();
        email = email == null ? null : email.trim();
    }
}
