package com.compweb.support_portal.ratelimit;

import static com.compweb.support_portal.ratelimit.TooManyRequestsException.roughly;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

/**
 * Limits new tickets, the one write anyone on the internet can make. It runs as a servlet
 * filter, before Spring reads the multipart body, so a flood is turned away without reading
 * up to 10 MB of screenshots per request. Every attempt counts, valid or not.
 */
@Component
public class TicketRateLimitFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(TicketRateLimitFilter.class);

    private final RateLimiter limiter;
    private final RateLimitProperties properties;
    private final HandlerExceptionResolver resolver;

    public TicketRateLimitFilter(RateLimiter limiter, RateLimitProperties properties,
                                 @Qualifier("handlerExceptionResolver") HandlerExceptionResolver resolver) {
        this.limiter = limiter;
        this.properties = properties;
        this.resolver = resolver;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !("POST".equals(request.getMethod()) && "/api/tickets".equals(request.getRequestURI()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        // The client's own address: nginx passes it on, and Tomcat trusts that only from a private network
        String client = request.getRemoteAddr();

        Optional<Duration> wait = limiter.tryConsume("tickets:client:" + client, properties.ticketsPerClient());
        if (wait.isPresent()) {
            log.info("Ticket limit reached for {}", client);
            reject(request, response, new TooManyRequestsException(
                    "You've sent several requests in a short time. Please wait " + roughly(wait.get())
                            + " before sending another one.", wait.get()));
            return;
        }

        wait = limiter.tryConsume("tickets:site", properties.ticketsSiteWide());
        if (wait.isPresent()) {
            log.warn("Site-wide ticket limit reached; turning away new tickets for {}", wait.get());
            reject(request, response, new TooManyRequestsException(
                    "We're receiving an unusual number of requests right now. Please try again in "
                            + roughly(wait.get()) + ".", wait.get()));
            return;
        }

        chain.doFilter(request, response);
    }

    // Through Spring MVC's exception handling, so the 429 has the same Problem Details shape as any error
    private void reject(HttpServletRequest request, HttpServletResponse response, TooManyRequestsException ex) {
        resolver.resolveException(request, response, null, ex);
    }
}
