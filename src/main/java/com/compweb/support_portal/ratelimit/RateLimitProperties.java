package com.compweb.support_portal.ratelimit;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Limits for the endpoints anyone can call. Each setting is a list: a request has to fit every
 * limit in it, so "5/10m,20/24h" allows short bursts but caps the day.
 *
 * @param enabled                 off only for load tests and the test suite
 * @param ticketsPerClient        new tickets from one client IP
 * @param ticketsSiteWide         new tickets from everyone together, so a bot on many IPs
 *                                still can't send thousands of emails from our address
 * @param loginFailuresPerClient  wrong passwords from one client IP
 * @param loginFailuresPerAccount wrong passwords for one admin email, from anywhere
 */
@ConfigurationProperties(prefix = "app.rate-limit")
public record RateLimitProperties(
        boolean enabled,
        List<Limit> ticketsPerClient,
        List<Limit> ticketsSiteWide,
        List<Limit> loginFailuresPerClient,
        List<Limit> loginFailuresPerAccount,
        List<Limit> statusLookupsPerClient) {

    public RateLimitProperties {
        ticketsPerClient = List.copyOf(ticketsPerClient);
        ticketsSiteWide = List.copyOf(ticketsSiteWide);
        loginFailuresPerClient = List.copyOf(loginFailuresPerClient);
        loginFailuresPerAccount = List.copyOf(loginFailuresPerAccount);
        statusLookupsPerClient = List.copyOf(statusLookupsPerClient);
    }
}
