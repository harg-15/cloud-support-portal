package com.compweb.support_portal.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Creates the admin from ADMIN_USERNAME / ADMIN_PASSWORD on startup.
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
        String username = properties.username();
        if (!StringUtils.hasText(username) || !StringUtils.hasText(properties.password())) {
            log.warn("ADMIN_USERNAME or ADMIN_PASSWORD is not set; no admin user created");
            return;
        }
        if (users.findByUsername(username).isPresent()) {
            return;
        }

        AdminUser admin = new AdminUser();
        admin.setUsername(username);
        admin.setPasswordHash(passwordEncoder.encode(properties.password()));
        users.save(admin);
        log.info("Created admin user '{}'", username);
    }
}
