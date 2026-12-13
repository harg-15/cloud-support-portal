package com.compweb.support_portal.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import org.junit.jupiter.api.Test;

class LimitTest {

    @Test
    void readsCountAndPeriod() {
        assertThat(Limit.valueOf("5/10m")).isEqualTo(new Limit(5, Duration.ofMinutes(10)));
        assertThat(Limit.valueOf(" 20 / 24h ")).isEqualTo(new Limit(20, Duration.ofHours(24)));
        assertThat(Limit.valueOf("300/PT1H")).isEqualTo(new Limit(300, Duration.ofHours(1)));
    }

    @Test
    void refusesNonsense() {
        assertThatThrownBy(() -> Limit.valueOf("5")).hasMessageContaining("like 5/10m");
        assertThatThrownBy(() -> Limit.valueOf("0/10m")).hasMessageContaining("at least 1");
        assertThatThrownBy(() -> Limit.valueOf("5/0s")).hasMessageContaining("positive period");
    }

    @Test
    void describesWaitsTheWayPeopleSayThem() {
        assertThat(TooManyRequestsException.roughly(Duration.ofSeconds(20))).isEqualTo("a minute");
        assertThat(TooManyRequestsException.roughly(Duration.ofSeconds(61))).isEqualTo("about 2 minutes");
        assertThat(TooManyRequestsException.roughly(Duration.ofMinutes(1))).isEqualTo("about 1 minute");
        assertThat(TooManyRequestsException.roughly(Duration.ofMinutes(59))).isEqualTo("about 59 minutes");
        assertThat(TooManyRequestsException.roughly(Duration.ofMinutes(61))).isEqualTo("about 2 hours");
    }

    @Test
    void neverAsksForAZeroSecondWait() {
        assertThat(new TooManyRequestsException("wait", Duration.ofMillis(1)).getRetryAfterSeconds()).isEqualTo(1);
        assertThat(new TooManyRequestsException("wait", Duration.ofMillis(1001)).getRetryAfterSeconds()).isEqualTo(2);
    }
}
