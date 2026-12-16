package com.compweb.support_portal.config;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.Predicate;
import org.springframework.boot.context.event.ApplicationEnvironmentPreparedEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.util.StringUtils;

/**
 * With the {@code prod} profile, refuses to start while any setting is missing or still has
 * its example value, and says which ones in a single message. Runs before anything connects to
 * the database or the mail server, so the error is this list and not a stack trace from deep
 * inside Hikari.
 *
 * <p>Registered in {@code SupportPortalApplication.main}, since it has to run before the
 * application context exists.
 */
public class ProductionSettingsCheck implements ApplicationListener<ApplicationEnvironmentPreparedEvent> {

    private record Rule(String name, String why, Predicate<String> ok) {
    }

    private static final Predicate<String> SET = StringUtils::hasText;

    private static boolean notExample(String value) {
        String lower = value == null ? "" : value.toLowerCase(Locale.ROOT);
        return StringUtils.hasText(value) && !lower.contains("changeme") && !lower.contains("example.com");
    }

    private static final List<Rule> RULES = List.of(
            new Rule("POSTGRES_PASSWORD", "the database password", ProductionSettingsCheck::notExample),
            new Rule("POSTGRES_USER", "the database user", ProductionSettingsCheck::notExample),
            new Rule("JWT_SECRET", "a random secret of at least 32 characters",
                    value -> notExample(value) && value.length() >= 32),
            new Rule("ADMIN_EMAIL", "the first admin's email", ProductionSettingsCheck::notExample),
            new Rule("ADMIN_PASSWORD", "the first admin's password, at least 12 characters",
                    value -> notExample(value) && value.length() >= 12),
            new Rule("MAIL_HOST", "the SMTP server (not Mailpit)",
                    value -> notExample(value) && !value.equals("localhost") && !value.equals("mailpit")),
            new Rule("MAIL_PORT", "the SMTP port, usually 587", SET),
            new Rule("MAIL_USERNAME", "the SMTP login", SET),
            new Rule("MAIL_PASSWORD", "the SMTP password", SET),
            new Rule("APP_BACKOFFICE_EMAIL", "the support team's address for new tickets",
                    ProductionSettingsCheck::notExample),
            new Rule("APP_MAIL_FROM", "the sender of every email", ProductionSettingsCheck::notExample),
            new Rule("RABBITMQ_USER", "the RabbitMQ user (not guest)",
                    value -> notExample(value) && !value.equals("guest")),
            new Rule("RABBITMQ_PASSWORD", "a RabbitMQ password of at least 16 characters",
                    value -> notExample(value) && value.length() >= 16),
            new Rule("GRAFANA_ADMIN_PASSWORD", "a Grafana admin password of at least 16 characters",
                    value -> notExample(value) && value.length() >= 16));

    @Override
    public void onApplicationEvent(ApplicationEnvironmentPreparedEvent event) {
        check(event.getEnvironment());
    }

    /** Throws if the prod profile is active and something is missing; does nothing otherwise. */
    static void check(Environment environment) {
        if (!environment.acceptsProfiles(Profiles.of("prod"))) {
            return;
        }
        List<String> problems = new ArrayList<>();
        for (Rule rule : RULES) {
            if (!rule.ok().test(environment.getProperty(rule.name()))) {
                problems.add("  " + rule.name() + ": " + rule.why());
            }
        }
        if (!"true".equalsIgnoreCase(environment.getProperty("MAIL_SMTP_AUTH"))
                || !"true".equalsIgnoreCase(environment.getProperty("MAIL_STARTTLS"))) {
            problems.add("  MAIL_SMTP_AUTH and MAIL_STARTTLS: both true, so mail is sent logged in and encrypted");
        }
        if ("false".equalsIgnoreCase(environment.getProperty("APP_RATE_LIMIT_ENABLED"))) {
            problems.add("  APP_RATE_LIMIT_ENABLED: must not be false in production");
        }
        problems.addAll(chatProblems(environment));
        if (!problems.isEmpty()) {
            throw new IllegalStateException("Not starting: the prod profile needs these settings "
                    + "(see docs/deployment.md):\n" + String.join("\n", problems));
        }
    }

    // The assistant is on by default. With a cloud provider it needs a key and a model; Ollama needs
    // neither, but on a server its address must be set, as there's no Ollama next to the container.
    private static List<String> chatProblems(Environment environment) {
        if ("false".equalsIgnoreCase(environment.getProperty("APP_CHAT_ENABLED"))) {
            return List.of();
        }
        String provider = environment.getProperty("APP_CHAT_PROVIDER", "ollama");
        List<String> problems = new ArrayList<>();
        switch (provider) {
            case "openai", "google-genai" -> {
                if (!SET.test(environment.getProperty("APP_CHAT_API_KEY"))) {
                    problems.add("  APP_CHAT_API_KEY: the " + provider + " API key for the support assistant");
                }
                if (!SET.test(environment.getProperty("APP_CHAT_MODEL"))) {
                    problems.add("  APP_CHAT_MODEL: which " + provider + " model the support assistant uses");
                }
            }
            case "ollama" -> {
                if (!SET.test(environment.getProperty("OLLAMA_BASE_URL"))) {
                    problems.add("  OLLAMA_BASE_URL: where Ollama runs, for the support assistant");
                }
            }
            default -> problems.add("  APP_CHAT_PROVIDER: ollama, openai or google-genai (or APP_CHAT_ENABLED=false)");
        }
        return problems;
    }
}
