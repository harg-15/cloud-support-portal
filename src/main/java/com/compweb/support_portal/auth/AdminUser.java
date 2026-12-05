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

    @CreationTimestamp
    private Instant createdAt;
}
