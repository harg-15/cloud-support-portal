package com.compweb.support_portal.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.Locale;

/**
 * Creates the admin from ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD on startup.
 * An existing user is left alone, so restarting never resets a password.
 */
@Component
public class AdminUserSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminUserSeeder.class);

    private final AdminProperties properties;
    private final AdminUserRepository users;
    private final PasswordEncoder passwordEncoder;

    public AdminUserSeeder(AdminProperties properties, AdminUserRepository users, PasswordEncoder passwordEncoder) {
        this.properties = properties;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!StringUtils.hasText(properties.name()) || !StringUtils.hasText(properties.email())
                || !StringUtils.hasText(properties.password())) {
            log.warn("ADMIN_NAME, ADMIN_EMAIL or ADMIN_PASSWORD is not set; no admin user created");
            return;
        }
        String email = properties.email().trim().toLowerCase(Locale.ROOT);
        if (users.findByEmailIgnoreCase(email).isPresent()) {
            return;
        }

        AdminUser admin = new AdminUser();
        admin.setName(properties.name().trim());
        admin.setEmail(email);
        admin.setPasswordHash(passwordEncoder.encode(properties.password()));
        users.save(admin);
        log.info("Created admin user {}", email);
    }
}
