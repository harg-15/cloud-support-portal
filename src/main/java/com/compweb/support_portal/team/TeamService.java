package com.compweb.support_portal.team;

import com.compweb.support_portal.auth.AdminPrincipal;
import com.compweb.support_portal.auth.AdminRole;
import com.compweb.support_portal.auth.AdminUser;
import com.compweb.support_portal.auth.AdminUserRepository;
import com.compweb.support_portal.auth.AuthService;
import com.compweb.support_portal.auth.dto.LoginResponse;
import com.compweb.support_portal.common.ApiException;
import com.compweb.support_portal.ratelimit.RateLimitProperties;
import com.compweb.support_portal.ratelimit.RateLimiter;
import com.compweb.support_portal.ratelimit.TooManyRequestsException;
import com.compweb.support_portal.team.dto.ChangePasswordRequest;
import com.compweb.support_portal.team.dto.CreateMemberRequest;
import com.compweb.support_portal.team.dto.TeamMemberResponse;
import com.compweb.support_portal.team.dto.TemporaryPasswordResponse;
import com.compweb.support_portal.team.dto.UpdateMemberRequest;
import com.compweb.support_portal.team.dto.UpdateProfileRequest;
import java.time.Clock;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The support team: admins add people, change their role, switch them off and reset their
 * passwords; everyone looks after their own name and password.
 *
 * <p>People are never deleted, only deactivated, so the notes and history they wrote keep
 * their name. A deactivated person's sessions end at once (the token filter checks).
 */
@Service
public class TeamService {

    private static final Logger log = LoggerFactory.getLogger(TeamService.class);

    private final AdminUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final Passwords passwords;
    private final AuthService authService;
    private final RateLimiter limiter;
    private final RateLimitProperties limits;
    private final Clock clock;

    public TeamService(AdminUserRepository users, PasswordEncoder passwordEncoder, Passwords passwords,
                       AuthService authService, RateLimiter limiter, RateLimitProperties limits, Clock clock) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.passwords = passwords;
        this.authService = authService;
        this.limiter = limiter;
        this.limits = limits;
        this.clock = clock;
    }

    /** Active people first, then by name. */
    @Transactional(readOnly = true)
    public List<TeamMemberResponse> list() {
        return users.findAll().stream()
                .sorted(Comparator.comparing(AdminUser::isActive).reversed()
                        .thenComparing(user -> user.getName().toLowerCase(Locale.ROOT)))
                .map(TeamMemberResponse::of)
                .toList();
    }

    @Transactional
    public TemporaryPasswordResponse add(CreateMemberRequest request, AdminPrincipal by) {
        String email = request.email().toLowerCase(Locale.ROOT);
        if (users.findByEmailIgnoreCase(email).isPresent()) {
            throw ApiException.conflict("Email already in use", "Someone on the team already uses " + email + ".");
        }

        String temporary = passwords.temporary();
        AdminUser user = new AdminUser();
        user.setName(request.name());
        user.setEmail(email);
        user.setRole(request.role());
        user.setPasswordHash(passwordEncoder.encode(temporary));
        user.setMustChangePassword(true);
        user.setPasswordChangedAt(clock.instant());
        users.save(user);

        log.info("{} added {} to the team as {}", by.email(), email, request.role());
        return new TemporaryPasswordResponse(TeamMemberResponse.of(user), temporary);
    }

    @Transactional
    public TeamMemberResponse update(Long id, UpdateMemberRequest request, AdminPrincipal by) {
        AdminUser user = require(id);
        boolean self = user.getId().equals(by.id());
        if (self && !request.active()) {
            throw ApiException.conflict("Can't deactivate yourself", "You can't deactivate your own account.");
        }
        if (self && request.role() != user.getRole()) {
            throw ApiException.conflict("Can't change your own role",
                    "You can't change your own role. Ask another admin.");
        }
        boolean losesAnAdmin = user.isActive() && user.getRole() == AdminRole.ADMIN
                && (!request.active() || request.role() != AdminRole.ADMIN);
        if (losesAnAdmin && users.countByRoleAndActiveTrue(AdminRole.ADMIN) <= 1) {
            throw ApiException.conflict("Last admin",
                    "The team needs at least one active admin. Make someone else an admin first.");
        }

        if (user.isActive() != request.active()) {
            log.info("{} {} {}", by.email(), request.active() ? "reactivated" : "deactivated", user.getEmail());
        }
        if (user.getRole() != request.role()) {
            log.info("{} changed the role of {} from {} to {}", by.email(), user.getEmail(), user.getRole(), request.role());
        }
        user.setName(request.name());
        user.setRole(request.role());
        user.setActive(request.active());
        return TeamMemberResponse.of(user);
    }

    /** A new temporary password; the person's sessions end, and they choose their own at the next login. */
    @Transactional
    public TemporaryPasswordResponse resetPassword(Long id, AdminPrincipal by) {
        AdminUser user = require(id);
        if (user.getId().equals(by.id())) {
            throw ApiException.conflict("Use your account page", "Change your own password on your account page.");
        }
        String temporary = passwords.temporary();
        user.setPasswordHash(passwordEncoder.encode(temporary));
        user.setMustChangePassword(true);
        user.setPasswordChangedAt(clock.instant());
        log.info("{} reset the password of {}", by.email(), user.getEmail());
        return new TemporaryPasswordResponse(TeamMemberResponse.of(user), temporary);
    }

    @Transactional(readOnly = true)
    public TeamMemberResponse me(AdminPrincipal me) {
        return TeamMemberResponse.of(require(me.id()));
    }

    @Transactional
    public TeamMemberResponse updateProfile(AdminPrincipal me, UpdateProfileRequest request) {
        AdminUser user = require(me.id());
        user.setName(request.name());
        return TeamMemberResponse.of(user);
    }

    /**
     * Wrong current passwords count towards the login limits for the account, so a session
     * left open can't be used to guess the password. Returns a new token: every other session
     * of this person ends, this one carries on.
     */
    @Transactional
    public LoginResponse changePassword(AdminPrincipal me, ChangePasswordRequest request) {
        AdminUser user = require(me.id());
        String accountKey = "login:account:" + user.getEmail();
        Optional<Duration> wait = limiter.waitBeforeNext(accountKey, limits.loginFailuresPerAccount());
        if (wait.isPresent()) {
            throw new TooManyRequestsException("Too many wrong passwords. Try again in "
                    + TooManyRequestsException.roughly(wait.get()) + ".", wait.get());
        }
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            limiter.record(accountKey, limits.loginFailuresPerAccount());
            throw new ApiException(HttpStatus.BAD_REQUEST, "Wrong password", "Your current password isn't right.");
        }
        if (request.newPassword().equals(request.currentPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Same password",
                    "Choose a new password, not the one you have now.");
        }
        passwords.check(request.newPassword(), user.getEmail());

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setMustChangePassword(false);
        user.setPasswordChangedAt(clock.instant());
        log.info("{} changed their password", user.getEmail());
        return authService.tokenFor(user);
    }

    private AdminUser require(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("Team member %d not found".formatted(id)));
    }
}
