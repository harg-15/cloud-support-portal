package com.compweb.support_portal.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** The first admin account, created at startup if it doesn't exist yet. */
@ConfigurationProperties(prefix = "app.admin")
public record AdminProperties(String name, String email, String password) {
}
