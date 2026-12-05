package com.compweb.support_portal.auth;

import com.compweb.support_portal.TestcontainersConfiguration;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static com.compweb.support_portal.auth.AdminLogin.bearer;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AuthApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AdminUserRepository users;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    private ResultActions login(String username, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\": \"%s\", \"password\": \"%s\"}".formatted(username, password)));
    }

    // --- POST /api/auth/login ---

    @Test
    void seededAdminIsStoredWithABcryptHash() {
        AdminUser admin = users.findByUsername(AdminLogin.USERNAME).orElseThrow();
        assertTrue(admin.getPasswordHash().startsWith("$2"));
    }

    @Test
    void loginReturnsTokenAndExpiry() throws Exception {
        login(AdminLogin.USERNAME, AdminLogin.PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.expiresAt").isNotEmpty());
    }

    @Test
    void wrongPasswordIs401() throws Exception {
        login(AdminLogin.USERNAME, "wrong-password")
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Unauthorized"))
                .andExpect(jsonPath("$.detail").value("Invalid username or password"));
    }

    @Test
    void unknownUsernameGivesTheSame401() throws Exception {
        login("nobody", AdminLogin.PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Invalid username or password"));
    }

    @Test
    void loginWithoutPasswordIs400() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"admin\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.password").exists());
    }

    // --- Protecting /api/admin/** ---

    @Test
    void adminApiWithoutTokenIs401ProblemDetails() throws Exception {
        mockMvc.perform(get("/api/admin/dashboard/summary"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("WWW-Authenticate", "Bearer"))
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.title").value("Unauthorized"))
                .andExpect(jsonPath("$.detail").value("Log in to use this endpoint."));
    }

    @Test
    void adminApiWithValidTokenIs200() throws Exception {
        String token = AdminLogin.token(mockMvc);

        mockMvc.perform(get("/api/admin/dashboard/summary").with(bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").exists());
    }

    @Test
    void expiredTokenIs401() throws Exception {
        String expired = Jwts.builder()
                .subject(AdminLogin.USERNAME)
                .issuedAt(Date.from(Instant.now().minusSeconds(7200)))
                .expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8)))
                .compact();

        mockMvc.perform(get("/api/admin/dashboard/summary").with(bearer(expired)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("The token is invalid or has expired. Please log in again."));
    }

    @Test
    void tamperedTokenIs401() throws Exception {
        String token = AdminLogin.token(mockMvc);
        String tampered = token.substring(0, token.length() - 2) + (token.endsWith("A") ? "BB" : "AA");

        mockMvc.perform(get("/api/admin/dashboard/summary").with(bearer(tampered)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void garbageTokenIs401() throws Exception {
        mockMvc.perform(get("/api/admin/dashboard/summary").with(bearer("not-a-jwt")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenForAUserThatNoLongerExistsIs401() throws Exception {
        String token = Jwts.builder()
                .subject("deleted-admin")
                .expiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8)))
                .compact();

        mockMvc.perform(get("/api/admin/dashboard/summary").with(bearer(token)))
                .andExpect(status().isUnauthorized());
    }

    // --- Public endpoints stay public ---

    @Test
    void swaggerIsPublic() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.components.securitySchemes.bearerAuth.scheme").value("bearer"));
    }

    @Test
    void unknownAdminPathWithTokenIs404Not401() throws Exception {
        String token = AdminLogin.token(mockMvc);

        mockMvc.perform(get("/api/admin/does-not-exist").with(bearer(token)))
                .andExpect(status().isNotFound());
    }
}
