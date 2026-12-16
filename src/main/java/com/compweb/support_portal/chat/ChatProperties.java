package com.compweb.support_portal.chat;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * The support assistant's settings (app.chat.*). Which AI provider and model it uses is
 * Spring AI's spring.ai.* (see application.properties).
 *
 * @param enabled          false hides the assistant on the website and refuses every chat
 * @param maxTurns         customer messages in one chat; after that they start a new one
 * @param maxMessageLength characters in one customer message
 * @param maxReplyTokens   upper bound on one reply, so a confused model can't run on
 * @param replyTimeout     a reply that takes longer is cut off with a friendly error
 */
@Validated
@ConfigurationProperties(prefix = "app.chat")
public record ChatProperties(
        boolean enabled,
        @Min(1) @Max(50) int maxTurns,
        @Min(100) @Max(4000) int maxMessageLength,
        @Min(100) @Max(4000) int maxReplyTokens,
        @NotNull Duration replyTimeout) {
}
