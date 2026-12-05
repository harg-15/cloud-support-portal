package com.compweb.support_portal.auth;

import com.compweb.support_portal.auth.dto.LoginResponse;
import com.compweb.support_portal.common.ApiException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    // One message for every failure: saying which part was wrong would tell an attacker which emails exist
    private static final String INVALID_LOGIN = "Invalid email or password";

    private final AdminUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    // Checked when the email doesn't exist, so an unknown email takes as long as a wrong password
    private final String dummyHash;

    public AuthService(AdminUserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional(readOnly = true)
    public LoginResponse login(String email, String password) {
        Optional<AdminUser> found = users.findByEmailIgnoreCase(email);
        String hash = found.map(AdminUser::getPasswordHash).orElse(dummyHash);
        boolean passwordMatches = passwordEncoder.matches(password, hash);

        AdminUser user = found.filter(u -> passwordMatches && u.isActive())
                .orElseThrow(() -> ApiException.unauthorized(INVALID_LOGIN));

        String token = jwtService.createToken(user);
        return new LoginResponse(token, "Bearer", jwtService.getExpiry().toSeconds(),
                new LoginResponse.AdminSummary(user.getId(), user.getName(), user.getEmail()));
    }
}
