package com.compweb.support_portal.notification;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;
import java.time.ZoneId;
import java.util.List;

/**
 * Our own mail settings (app.mail.*). The SMTP connection itself is Spring Boot's spring.mail.*.
 *
 * @param enabled    false turns ticket emails off, e.g. in tests or on a machine without SMTP
 * @param from       sender address, may include a name: "CompWeb Support &lt;no-reply@compwebsol.in&gt;"
 * @param backoffice support team address that gets a copy of every new ticket
 * @param replyTo    where replies to our emails go; empty means back to the sender address
 * @param timeZone   times in emails are shown in this zone; the database keeps UTC
 * @param retryDelays how long to wait before each new attempt when the mail server fails; the
 *                    email is given up (FAILED) once all of them are used
 * @param keepSent    how long sent emails stay in the outbox table before they're removed
 */
@Validated   // a typo in the config stops the app at startup instead of failing on the first ticket
@ConfigurationProperties(prefix = "app.mail")
public record AppMailProperties(
        boolean enabled,
        @NotBlank String from,
        @NotBlank @Email String backoffice,
        @Email String replyTo,
        @NotNull ZoneId timeZone,
        @NotEmpty List<@NotNull Duration> retryDelays,
        @NotNull Duration keepSent) {
}
