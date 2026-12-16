package com.compweb.support_portal.config;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class ProductionSettingsCheckTest {

    private static MockEnvironment production() {
        MockEnvironment environment = new MockEnvironment()
                .withProperty("POSTGRES_USER", "portal")
                .withProperty("POSTGRES_PASSWORD", "k3v9-long-db-password")
                .withProperty("JWT_SECRET", "x".repeat(48))
                .withProperty("ADMIN_EMAIL", "admin@compwebsol.in")
                .withProperty("ADMIN_PASSWORD", "a-strong-first-password")
                .withProperty("MAIL_HOST", "smtp.compwebsol.in")
                .withProperty("MAIL_PORT", "587")
                .withProperty("MAIL_USERNAME", "portal@compwebsol.in")
                .withProperty("MAIL_PASSWORD", "smtp-secret")
                .withProperty("MAIL_SMTP_AUTH", "true")
                .withProperty("MAIL_STARTTLS", "true")
                .withProperty("APP_BACKOFFICE_EMAIL", "cloudsupport@compwebsol.in")
                .withProperty("APP_MAIL_FROM", "CompWeb Support <no-reply@compwebsol.in>")
                .withProperty("RABBITMQ_USER", "portal")
                .withProperty("RABBITMQ_PASSWORD", "a-long-rabbitmq-secret")
                .withProperty("GRAFANA_ADMIN_PASSWORD", "a-long-grafana-secret")
                .withProperty("OLLAMA_BASE_URL", "http://ollama.internal:11434");
        environment.setActiveProfiles("prod");
        return environment;
    }

    @Test
    void startsWhenEverythingIsSet() {
        assertThatCode(() -> ProductionSettingsCheck.check(production())).doesNotThrowAnyException();
    }

    @Test
    void developmentIsNeverChecked() {
        assertThatCode(() -> ProductionSettingsCheck.check(new MockEnvironment())).doesNotThrowAnyException();
    }

    @Test
    void listsEveryProblemAtOnce() {
        MockEnvironment environment = production()
                .withProperty("JWT_SECRET", "changeme-generate-a-long-random-value")
                .withProperty("MAIL_HOST", "mailpit")
                .withProperty("APP_BACKOFFICE_EMAIL", "backoffice@example.com");
        environment.setProperty("MAIL_PORT", "");
        environment.setProperty("MAIL_PASSWORD", "");

        assertThatThrownBy(() -> ProductionSettingsCheck.check(environment))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET")
                .hasMessageContaining("MAIL_HOST")
                .hasMessageContaining("MAIL_PORT")
                .hasMessageContaining("MAIL_PASSWORD")
                .hasMessageContaining("APP_BACKOFFICE_EMAIL")
                .hasMessageNotContaining("POSTGRES_PASSWORD");
    }

    @Test
    void wantsEncryptedMailAndRateLimits() {
        MockEnvironment environment = production()
                .withProperty("MAIL_STARTTLS", "false")
                .withProperty("APP_RATE_LIMIT_ENABLED", "false");

        assertThatThrownBy(() -> ProductionSettingsCheck.check(environment))
                .hasMessageContaining("MAIL_STARTTLS")
                .hasMessageContaining("APP_RATE_LIMIT_ENABLED");
    }

    @Test
    void shortSecretsAreRefused() {
        MockEnvironment environment = production()
                .withProperty("JWT_SECRET", "too-short")
                .withProperty("ADMIN_PASSWORD", "short");

        assertThatThrownBy(() -> ProductionSettingsCheck.check(environment))
                .hasMessageContaining("JWT_SECRET")
                .hasMessageContaining("ADMIN_PASSWORD");
    }

    @Test
    void aCloudAssistantNeedsItsKeyAndModel() {
        MockEnvironment environment = production().withProperty("APP_CHAT_PROVIDER", "openai");

        assertThatThrownBy(() -> ProductionSettingsCheck.check(environment))
                .hasMessageContaining("APP_CHAT_API_KEY")
                .hasMessageContaining("APP_CHAT_MODEL");

        environment.withProperty("APP_CHAT_API_KEY", "sk-test").withProperty("APP_CHAT_MODEL", "a-small-model");
        assertThatCode(() -> ProductionSettingsCheck.check(environment)).doesNotThrowAnyException();
    }

    @Test
    void anAssistantThatIsOffNeedsNothing() {
        MockEnvironment environment = production()
                .withProperty("APP_CHAT_ENABLED", "false")
                .withProperty("APP_CHAT_PROVIDER", "something-else");
        assertThatCode(() -> ProductionSettingsCheck.check(environment)).doesNotThrowAnyException();
    }
}
