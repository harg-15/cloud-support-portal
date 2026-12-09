package com.compweb.support_portal.auth;

import com.compweb.support_portal.TestcontainersConfiguration;
import com.jayway.jsonpath.JsonPath;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static com.compweb.support_portal.auth.AdminLogin.bearer;
import static org.junit.jupiter.api.Assertions.assertEquals;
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

    private static final String SECOND_ADMIN = "second.admin@compwebsol.in";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AdminUserRepository users;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    // The seeded admin is shared with other test classes; only remove what these tests add
    @AfterEach
    void removeExtraAdmins() {
        users.findByEmailIgnoreCase(SECOND_ADMIN).ifPresent(users::delete);
    }

    private ResultActions login(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, password)));
    }

    private AdminUser saveSecondAdmin(boolean active) {
        AdminUser user = new AdminUser();
        user.setName("Second Admin");
        user.setEmail(SECOND_ADMIN);
        user.setPasswordHash(passwordEncoder.encode("second-password"));
        user.setActive(active);
        return users.save(user);
    }

    private String signedToken(String subject, Instant expiresAt) {
        return Jwts.builder()
                .subject(subject)
                .issuedAt(Date.from(expiresAt.minusSeconds(3600)))
                .expiration(Date.from(expiresAt))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }

    // --- Seeding ---

    @Test
    void seededAdminIsStoredWithABcryptHash() {
        AdminUser admin = users.findByEmailIgnoreCase(AdminLogin.EMAIL).orElseThrow();

        assertEquals("Test Admin", admin.getName());
        assertTrue(admin.isActive());
        assertTrue(admin.getPasswordHash().startsWith("$2"));
    }

    // --- POST /api/auth/login ---

    @Test
    void loginReturnsTheContractTheAdminAppExpects() throws Exception {
        AdminUser admin = users.findByEmailIgnoreCase(AdminLogin.EMAIL).orElseThrow();

        login(AdminLogin.EMAIL, AdminLogin.PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.expiresIn").value(3600))
                .andExpect(jsonPath("$.admin.id").value(admin.getId()))
                .andExpect(jsonPath("$.admin.name").value("Test Admin"))
                .andExpect(jsonPath("$.admin.email").value(AdminLogin.EMAIL))
                .andExpect(jsonPath("$.admin.passwordHash").doesNotExist());
    }

    @Test
    void emailIsMatchedIgnoringCaseAndSpaces() throws Exception {
        login("  Admin@CompWebSol.in ", AdminLogin.PASSWORD)
                .andExpect(status().isOk());
    }

    @Test
    void wrongPasswordIs401ProblemDetails() throws Exception {
        login(AdminLogin.EMAIL, "wrong-password")
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.title").value("Unauthorized"))
                .andExpect(jsonPath("$.detail").value("Invalid email or password"));
    }

    @Test
    void unknownEmailGivesTheSame401() throws Exception {
        login("nobody@compwebsol.in", AdminLogin.PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Invalid email or password"));
    }

    @Test
    void inactiveAdminGetsTheSame401EvenWithTheRightPassword() throws Exception {
        saveSecondAdmin(false);

        login(SECOND_ADMIN, "second-password")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Invalid email or password"));
    }

    @Test
    void loginWithoutPasswordIs400() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"admin@compwebsol.in\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.password").exists());
    }

    @Test
    void loginWithMalformedEmailIs400() throws Exception {
        login("not-an-email", AdminLogin.PASSWORD)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists());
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
        String expired = signedToken(AdminLogin.EMAIL, Instant.now().minusSeconds(60));

        mockMvc.perform(get("/api/admin/dashboard/summary").with(bearer(expired)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("The token is invalid or has expired. Please log in again."));
    }

    @Test
    void tamperedTokenIs401() throws Exception {
        String token = AdminLogin.token(mockMvc);
        // Change the first signature character: the last one has bits base64url ignores
        int signature = token.lastIndexOf('.') + 1;
        char first = token.charAt(signature);
        String tampered = token.substring(0, signature) + (first == 'A' ? 'B' : 'A') + token.substring(signature + 1);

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
        String token = signedToken("deleted.admin@compwebsol.in", Instant.now().plusSeconds(3600));

        mockMvc.perform(get("/api/admin/dashboard/summary").with(bearer(token)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenStopsWorkingWhenTheAdminIsDeactivated() throws Exception {
        AdminUser second = saveSecondAdmin(true);
        String body = login(SECOND_ADMIN, "second-password")
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.accessToken");

        second.setActive(false);
        users.save(second);

        mockMvc.perform(get("/api/admin/dashboard/summary").with(bearer(token)))
                .andExpect(status().isUnauthorized());
    }

    // --- Public endpoints stay public ---

    @Test
    void swaggerIsPublicAndOffersBearerLogin() throws Exception {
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
