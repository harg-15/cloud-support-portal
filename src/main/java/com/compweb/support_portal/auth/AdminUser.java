package com.compweb.support_portal.auth;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "admin_user")
@Getter @Setter @NoArgsConstructor
public class AdminUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    private String email;            // stored in lower case; used to log in

    private String passwordHash;     // BCrypt, never the plain password

    @Enumerated(EnumType.STRING)
    private AdminRole role = AdminRole.ADMIN;

    private boolean active = true;   // inactive users can't log in, and their tokens stop working

    // Set for a new account or after a reset: the person has to choose a password before anything else
    private boolean mustChangePassword;

    // Tokens issued before this stop working, which signs out other sessions after a password change
    private Instant passwordChangedAt = Instant.now();

    private Instant lastLoginAt;

    @CreationTimestamp
    private Instant createdAt;
}
