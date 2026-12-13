package com.compweb.support_portal.ratelimit;

import com.compweb.support_portal.common.ApiException;
import java.time.Duration;
import org.springframework.http.HttpStatus;

/** 429, with how long the client should wait (sent as the Retry-After header). */
public class TooManyRequestsException extends ApiException {

    private final Duration retryAfter;

    public TooManyRequestsException(String detail, Duration retryAfter) {
        super(HttpStatus.TOO_MANY_REQUESTS, "Too many requests", detail);
        this.retryAfter = retryAfter;
    }

    public Duration getRetryAfter() {
        return retryAfter;
    }

    /** Whole seconds, rounded up, never 0: "Retry-After: 0" would invite an instant retry. */
    public long getRetryAfterSeconds() {
        return Math.max(1, (retryAfter.toMillis() + 999) / 1000);
    }

    /** "a minute", "about 8 minutes", "about 2 hours": for messages people read. */
    public static String roughly(Duration wait) {
        long minutes = (wait.toSeconds() + 59) / 60;
        if (wait.toSeconds() < 60) return "a minute";
        if (minutes < 60) return "about " + minutes + (minutes == 1 ? " minute" : " minutes");
        long hours = (minutes + 59) / 60;
        return "about " + hours + (hours == 1 ? " hour" : " hours");
    }
}
