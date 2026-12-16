package com.compweb.support_portal.ratelimit;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import io.github.bucket4j.EstimationProbe;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/**
 * Token buckets, one per key ("tickets:client:203.0.113.7", "login:account:x@y.com", ...).
 * Each limit refills steadily: 5/10m gives back one request every 2 minutes rather than
 * all five at the end of a window, so nobody waits longer than they need to.
 *
 * <p>Buckets live in memory, which is right for one API instance. Running several would need
 * a shared store (Bucket4j supports Redis and JDBC) so the limits add up across instances.
 */
@Component
public class RateLimiter {

    private final boolean enabled;
    private final Cache<String, Bucket> buckets;

    public RateLimiter(RateLimitProperties properties) {
        this.enabled = properties.enabled();
        // A bucket left alone for its longest period is full again, so forgetting it changes nothing
        Duration longest = Stream.of(properties.ticketsPerClient(), properties.ticketsSiteWide(),
                        properties.loginFailuresPerClient(), properties.loginFailuresPerAccount(),
                        properties.statusLookupsPerClient(), properties.chatMessagesPerClient(),
                        properties.chatMessagesSiteWide())
                .flatMap(List::stream)
                .map(Limit::period)
                .max(Duration::compareTo)
                .orElse(Duration.ofHours(1));
        this.buckets = Caffeine.newBuilder()
                .expireAfterAccess(longest)
                // An attacker cycling through addresses can't grow this without bound
                .maximumSize(200_000)
                .build();
    }

    /** Takes one request from the bucket. Empty if allowed; otherwise how long until one fits. */
    public Optional<Duration> tryConsume(String key, List<Limit> limits) {
        if (!enabled || limits.isEmpty()) return Optional.empty();
        ConsumptionProbe probe = bucket(key, limits).tryConsumeAndReturnRemaining(1);
        return probe.isConsumed() ? Optional.empty() : Optional.of(Duration.ofNanos(probe.getNanosToWaitForRefill()));
    }

    /** Like {@link #tryConsume} but only looks: for failed logins, which count once they've failed. */
    public Optional<Duration> waitBeforeNext(String key, List<Limit> limits) {
        if (!enabled || limits.isEmpty()) return Optional.empty();
        EstimationProbe probe = bucket(key, limits).estimateAbilityToConsume(1);
        return probe.canBeConsumed() ? Optional.empty() : Optional.of(Duration.ofNanos(probe.getNanosToWaitForRefill()));
    }

    /** Counts one event whether or not it still fits (the event has already happened). */
    public void record(String key, List<Limit> limits) {
        if (!enabled || limits.isEmpty()) return;
        bucket(key, limits).tryConsume(1);
    }

    private Bucket bucket(String key, List<Limit> limits) {
        return buckets.get(key, k -> {
            var builder = Bucket.builder();
            for (Limit limit : limits) {
                builder.addLimit(bandwidth -> bandwidth.capacity(limit.count()).refillGreedy(limit.count(), limit.period()));
            }
            return builder.build();
        });
    }
}
