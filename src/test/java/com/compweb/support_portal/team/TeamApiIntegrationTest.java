package com.compweb.support_portal.team;

import static com.compweb.support_portal.auth.AdminLogin.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.compweb.support_portal.TestcontainersConfiguration;
import com.compweb.support_portal.auth.AdminLogin;
import com.compweb.support_portal.auth.AdminUserRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class TeamApiIntegrationTest {

    private static final String PRIYA = "priya.nair@compwebsol.in";
    private static final String RAHUL = "rahul.mehta@compwebsol.in";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AdminUserRepository users;

    private String admin;

    @BeforeEach
    void logIn() throws Exception {
        admin = AdminLogin.token(mockMvc);
    }

    // The seeded admin is shared with other test classes; only remove the people these tests add
    @AfterEach
    void removeAddedPeople() {
        users.findAll().stream()
                .filter(user -> !user.getEmail().equals(AdminLogin.EMAIL))
                .forEach(users::delete);
    }

    private ResultActions add(String name, String email, String role) throws Exception {
        return mockMvc.perform(post("/api/admin/users").with(bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"%s\", \"email\": \"%s\", \"role\": \"%s\"}".formatted(name, email, role)));
    }

    /** Adds someone and returns their temporary password. */
    private String addAndGetPassword(String name, String email, String role) throws Exception {
        String body = add(name, email, role).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.temporaryPassword");
    }

    private ResultActions login(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, password)));
    }

    private String token(String email, String password) throws Exception {
        String body = login(email, password).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.accessToken");
    }

    private ResultActions changePassword(String token, String current, String next) throws Exception {
        return mockMvc.perform(post("/api/admin/me/password").with(bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\": \"%s\", \"newPassword\": \"%s\"}".formatted(current, next)));
    }

    private ResultActions update(Long id, String name, String role, boolean active, String token) throws Exception {
        return mockMvc.perform(put("/api/admin/users/" + id).with(bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"%s\", \"role\": \"%s\", \"active\": %s}".formatted(name, role, active)));
    }

    private Long idOf(String email) {
        return users.findByEmailIgnoreCase(email).orElseThrow().getId();
    }

    @Test
    void aNewAgentMustChooseTheirOwnPasswordBeforeWorkingOnTickets() throws Exception {
        String temporary = addAndGetPassword("Priya Nair", PRIYA, "AGENT");
        assertThat(temporary).hasSize(16);

        login(PRIYA, temporary)
                .andExpect(jsonPath("$.admin.role").value("AGENT"))
                .andExpect(jsonPath("$.admin.mustChangePassword").value(true));
        String first = token(PRIYA, temporary);

        // Only their own account is open until they choose a password
        mockMvc.perform(get("/api/admin/tickets").with(bearer(first))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/me").with(bearer(first)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(PRIYA))
                .andExpect(jsonPath("$.mustChangePassword").value(true));

        String body = changePassword(first, temporary, "monsoon-ledger-42")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.admin.mustChangePassword").value(false))
                .andReturn().getResponse().getContentAsString();
        String second = JsonPath.read(body, "$.accessToken");

        // The temporary session is over; the new one works on tickets but not on the team
        mockMvc.perform(get("/api/admin/me").with(bearer(first))).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/tickets").with(bearer(second))).andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/users").with(bearer(second))).andExpect(status().isForbidden());
        login(PRIYA, "monsoon-ledger-42").andExpect(status().isOk());
        login(PRIYA, temporary).andExpect(status().isUnauthorized());
    }

    @Test
    void listsTheTeamWithoutPasswords() throws Exception {
        add("Priya Nair", PRIYA, "AGENT").andExpect(status().isCreated());

        mockMvc.perform(get("/api/admin/users").with(bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.email == '%s')].role".formatted(PRIYA)).value("AGENT"))
                .andExpect(jsonPath("$[?(@.email == '%s')].active".formatted(PRIYA)).value(true))
                .andExpect(jsonPath("$[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$[0].temporaryPassword").doesNotExist());
    }

    @Test
    void anEmailCanOnlyBeUsedOnce() throws Exception {
        add("Priya Nair", PRIYA, "AGENT").andExpect(status().isCreated());
        add("Priya N", "  PRIYA.NAIR@compwebsol.in ", "ADMIN")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Someone on the team already uses priya.nair@compwebsol.in."));
    }

    @Test
    void checksWhatIsSent() throws Exception {
        add("", "not-an-email", "OWNER").andExpect(status().isBadRequest());
        add("Priya Nair", "not-an-email", "AGENT")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists());
    }

    @Test
    void deactivatingSomeoneSignsThemOutAtOnce() throws Exception {
        String temporary = addAndGetPassword("Priya Nair", PRIYA, "AGENT");
        String priya = token(PRIYA, temporary);
        mockMvc.perform(get("/api/admin/me").with(bearer(priya))).andExpect(status().isOk());

        update(idOf(PRIYA), "Priya Nair", "AGENT", false, admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(get("/api/admin/me").with(bearer(priya))).andExpect(status().isUnauthorized());
        login(PRIYA, temporary).andExpect(status().isUnauthorized());

        update(idOf(PRIYA), "Priya Nair", "AGENT", true, admin).andExpect(status().isOk());
        login(PRIYA, temporary).andExpect(status().isOk());
    }

    @Test
    void anAdminCanPromoteAndRenameSomeone() throws Exception {
        String temporary = addAndGetPassword("Priya Nair", PRIYA, "AGENT");
        update(idOf(PRIYA), "Priya Nair-Menon", "ADMIN", true, admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Priya Nair-Menon"))
                .andExpect(jsonPath("$.role").value("ADMIN"));
        login(PRIYA, temporary).andExpect(jsonPath("$.admin.role").value("ADMIN"));
    }

    @Test
    void nobodyCanLockThemselvesOut() throws Exception {
        Long me = idOf(AdminLogin.EMAIL);
        update(me, "Test Admin", "ADMIN", false, admin)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("You can't deactivate your own account."));
        update(me, "Test Admin", "AGENT", true, admin)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("You can't change your own role. Ask another admin."));
        mockMvc.perform(post("/api/admin/users/" + me + "/password-reset").with(bearer(admin)))
                .andExpect(status().isConflict());
    }

    @Test
    void aResetSignsThePersonOutAndGivesThemATemporaryPassword() throws Exception {
        String temporary = addAndGetPassword("Rahul Mehta", RAHUL, "AGENT");
        String rahul = token(RAHUL, temporary);
        changePassword(rahul, temporary, "copper-river-1987").andExpect(status().isOk());
        String session = token(RAHUL, "copper-river-1987");

        String body = mockMvc.perform(post("/api/admin/users/" + idOf(RAHUL) + "/password-reset").with(bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.member.mustChangePassword").value(true))
                .andReturn().getResponse().getContentAsString();
        String reset = JsonPath.read(body, "$.temporaryPassword");

        mockMvc.perform(get("/api/admin/me").with(bearer(session))).andExpect(status().isUnauthorized());
        login(RAHUL, "copper-river-1987").andExpect(status().isUnauthorized());
        login(RAHUL, reset).andExpect(jsonPath("$.admin.mustChangePassword").value(true));
    }

    @Test
    void passwordsHaveToBeReasonable() throws Exception {
        String temporary = addAndGetPassword("Priya Nair", PRIYA, "AGENT");
        String priya = token(PRIYA, temporary);

        changePassword(priya, "wrong-current-1", "monsoon-ledger-42")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Your current password isn't right."));
        changePassword(priya, temporary, "short1")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Use at least 10 characters."));
        changePassword(priya, temporary, "aaaaaaaaaaaa")
                .andExpect(jsonPath("$.detail").value("Choose a password that's harder to guess."));
        changePassword(priya, temporary, "priya.nair-2026")
                .andExpect(jsonPath("$.detail").value("Don't use your email address in your password."));
        changePassword(priya, temporary, temporary)
                .andExpect(jsonPath("$.detail").value("Choose a new password, not the one you have now."));
        changePassword(priya, temporary, "x".repeat(40) + "é".repeat(20))
                .andExpect(jsonPath("$.detail").value("Use at most 72 characters."));
    }

    @Test
    void everyoneCanRenameThemselves() throws Exception {
        String temporary = addAndGetPassword("Priya Nair", PRIYA, "AGENT");
        String priya = token(PRIYA, temporary);
        mockMvc.perform(put("/api/admin/me").with(bearer(priya)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \"  Priya N. Nair \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Priya N. Nair"));
        login(PRIYA, temporary).andExpect(jsonPath("$.admin.name").value("Priya N. Nair"));
    }

    @Test
    void agentsCannotManageTheTeam() throws Exception {
        String temporary = addAndGetPassword("Priya Nair", PRIYA, "AGENT");
        String priya = token(PRIYA, temporary);
        changePassword(priya, temporary, "monsoon-ledger-42").andExpect(status().isOk());
        String agent = token(PRIYA, "monsoon-ledger-42");

        mockMvc.perform(get("/api/admin/users").with(bearer(agent))).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/users").with(bearer(agent)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \"Rahul\", \"email\": \"%s\", \"role\": \"ADMIN\"}".formatted(RAHUL)))
                .andExpect(status().isForbidden());
        update(idOf(PRIYA), "Priya", "ADMIN", true, agent).andExpect(status().isForbidden());
    }
}
