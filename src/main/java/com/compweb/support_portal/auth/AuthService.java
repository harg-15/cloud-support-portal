package com.compweb.support_portal.auth;

import com.compweb.support_portal.auth.dto.LoginResponse;
import com.compweb.support_portal.common.ApiException;
import com.compweb.support_portal.ratelimit.RateLimitProperties;
import com.compweb.support_portal.ratelimit.RateLimiter;
import com.compweb.support_portal.ratelimit.TooManyRequestsException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    // One message for every failure: saying which part was wrong would tell an attacker which emails exist
    private static final String INVALID_LOGIN = "Invalid email or password";

    private final AdminUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RateLimiter limiter;
    private final RateLimitProperties limits;
    private final Clock clock;

    // Checked when the email doesn't exist, so an unknown email takes as long as a wrong password
    private final String dummyHash;

    public AuthService(AdminUserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService,
                       RateLimiter limiter, RateLimitProperties limits, Clock clock) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.limiter = limiter;
        this.limits = limits;
        this.clock = clock;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    /**
     * Only failures count towards the login limits, so an admin who types their password
     * correctly is never slowed down. Once a limit is reached, every attempt is refused
     * without checking the password, the right one included, until the wait is over.
     *
     * <p>The per-account limit is deliberately loose: a strict one would let anyone who knows
     * an admin's email lock that admin out. It's there to slow down guessing from many IPs.
     */
    @Transactional
    public LoginResponse login(String email, String password, String client) {
        String clientKey = "login:client:" + client;
        String accountKey = "login:account:" + email.trim().toLowerCase(Locale.ROOT);
        Optional<Duration> wait = Stream.of(
                        limiter.waitBeforeNext(clientKey, limits.loginFailuresPerClient()),
                        limiter.waitBeforeNext(accountKey, limits.loginFailuresPerAccount()))
                .flatMap(Optional::stream)
                .max(Duration::compareTo);
        if (wait.isPresent()) {
            throw new TooManyRequestsException(
                    "Too many failed logins. Try again in " + TooManyRequestsException.roughly(wait.get()) + ".",
                    wait.get());
        }

        Optional<AdminUser> found = users.findByEmailIgnoreCase(email);
        String hash = found.map(AdminUser::getPasswordHash).orElse(dummyHash);
        boolean passwordMatches = passwordEncoder.matches(password, hash);

        AdminUser user = found.filter(u -> passwordMatches && u.isActive()).orElseThrow(() -> {
            limiter.record(clientKey, limits.loginFailuresPerClient());
            limiter.record(accountKey, limits.loginFailuresPerAccount());
            log.info("Failed login for {} from {}", email, client);
            return ApiException.unauthorized(INVALID_LOGIN);
        });

        user.setLastLoginAt(clock.instant());
        return tokenFor(user);
    }

    /** A fresh token for someone already known to be who they say, e.g. right after changing their password. */
    public LoginResponse tokenFor(AdminUser user) {
        String token = jwtService.createToken(user);
        return new LoginResponse(token, "Bearer", jwtService.getExpiry().toSeconds(),
                new LoginResponse.AdminSummary(user.getId(), user.getName(), user.getEmail(),
                        user.getRole(), user.isMustChangePassword()));
    }
}
