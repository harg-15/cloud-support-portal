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

    private final AdminUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    // Checked when the username doesn't exist, so a wrong username takes as long as a wrong password
    // and response times don't reveal which usernames are real
    private final String dummyHash;

    public AuthService(AdminUserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional(readOnly = true)
    public LoginResponse login(String username, String password) {
        Optional<AdminUser> user = users.findByUsername(username);
        String hash = user.map(AdminUser::getPasswordHash).orElse(dummyHash);

        if (!passwordEncoder.matches(password, hash) || user.isEmpty()) {
            throw ApiException.unauthorized("Invalid username or password");
        }

        JwtService.IssuedToken issued = jwtService.createToken(user.get());
        return new LoginResponse(issued.token(), issued.expiresAt());
    }
}
