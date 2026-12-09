package com.compweb.support_portal.notification;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.ZoneId;

/**
 * Our own mail settings (app.mail.*). The SMTP connection itself is Spring Boot's spring.mail.*.
 *
 * @param enabled    false turns ticket emails off, e.g. in tests or on a machine without SMTP
 * @param from       sender address, may include a name: "CompWeb Support &lt;no-reply@compwebsol.in&gt;"
 * @param backoffice support team address that gets a copy of every new ticket
 * @param timeZone   times in emails are shown in this zone; the database keeps UTC
 */
@Validated   // a typo in the config stops the app at startup instead of failing on the first ticket
@ConfigurationProperties(prefix = "app.mail")
public record AppMailProperties(
        boolean enabled,
        @NotBlank String from,
        @NotBlank @Email String backoffice,
        @NotNull ZoneId timeZone) {
}
