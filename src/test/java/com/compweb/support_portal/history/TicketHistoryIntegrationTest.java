package com.compweb.support_portal.history;

import static com.compweb.support_portal.auth.AdminLogin.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.compweb.support_portal.TestcontainersConfiguration;
import com.compweb.support_portal.auth.AdminLogin;
import com.compweb.support_portal.ticket.SupportTicketRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class TicketHistoryIntegrationTest {

    private static final String TICKET = """
            {
              "customerName": "Rahul Sharma",
              "email": "rahul@customer.com",
              "priority": "LOW",
              "complaintType": "COMPLAINT",
              "contactNo": "+91 9876543210",
              "organizationName": "Customer Pvt. Ltd.",
              "cloudUsername": "cust123",
              "serverNameOrIp": "srv-cx-01",
              "subject": "Server Slow Performance",
              "message": "The application is running slow."
            }
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private SupportTicketRepository tickets;

    @Autowired
    private JdbcTemplate jdbc;

    private String token;
    private Long id;

    @BeforeEach
    void submitATicket() throws Exception {
        jdbc.execute("TRUNCATE ticket_event, ticket_comment, ticket_attachment, support_ticket RESTART IDENTITY");
        token = AdminLogin.token(mockMvc);
        mockMvc.perform(multipart("/api/tickets")
                        .file(new MockMultipartFile("ticket", "", MediaType.APPLICATION_JSON_VALUE, TICKET.getBytes())))
                .andExpect(status().isCreated());
        id = tickets.findAll().getFirst().getId();
    }

    private ResultActions history() throws Exception {
        return mockMvc.perform(get("/api/admin/tickets/" + id + "/history").with(bearer(token)));
    }

    private ResultActions edit(String priority, String subject) throws Exception {
        return mockMvc.perform(put("/api/admin/tickets/" + id).with(bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"priority": "%s", "complaintType": "COMPLAINT", "subject": "%s",
                         "contactNo": "+91 9876543210", "serverNameOrIp": "srv-cx-01"}
                        """.formatted(priority, subject)));
    }

    private ResultActions comment(String type) throws Exception {
        return mockMvc.perform(post("/api/admin/tickets/" + id + "/comments").with(bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\": \"%s\", \"body\": \"Looking into it.\"}".formatted(type)));
    }

    @Test
    void startsWithTheCustomerSubmittingIt() throws Exception {
        history()
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].type").value("CREATED"))
                .andExpect(jsonPath("$[0].actorName", nullValue()));
    }

    @Test
    void recordsWhoChangedWhatInOrder() throws Exception {
        mockMvc.perform(patch("/api/admin/tickets/" + id + "/status").with(bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\": \"IN_PROGRESS\"}"))
                .andExpect(status().isOk());
        edit("HIGH", "  Server down since 10am ").andExpect(status().isOk());
        comment("INTERNAL_NOTE").andExpect(status().isCreated());
        comment("CUSTOMER_REPLY").andExpect(status().isCreated());

        history()
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[1].type").value("STATUS_CHANGED"))
                .andExpect(jsonPath("$[1].actorName").value("Test Admin"))
                .andExpect(jsonPath("$[1].field").value("status"))
                .andExpect(jsonPath("$[1].oldValue").value("OPEN"))
                .andExpect(jsonPath("$[1].newValue").value("IN_PROGRESS"))
                .andExpect(jsonPath("$[2].type").value("EDITED"))
                .andExpect(jsonPath("$[2].field").value("priority"))
                .andExpect(jsonPath("$[2].oldValue").value("LOW"))
                .andExpect(jsonPath("$[2].newValue").value("HIGH"))
                .andExpect(jsonPath("$[3].field").value("subject"))
                .andExpect(jsonPath("$[3].oldValue").value("Server Slow Performance"))
                .andExpect(jsonPath("$[3].newValue").value("Server down since 10am"))
                .andExpect(jsonPath("$[4].type").value("NOTE_ADDED"))
                .andExpect(jsonPath("$[5].type").value("REPLY_SENT"))
                .andExpect(jsonPath("$[5].actorName").value("Test Admin"));
    }

    @Test
    void savingWithoutChangesAddsNothing() throws Exception {
        edit("LOW", "Server Slow Performance").andExpect(status().isOk());
        history().andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void aRefusedChangeLeavesNoTrace() throws Exception {
        mockMvc.perform(patch("/api/admin/tickets/" + id + "/status").with(bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\": \"RESOLVED\"}"))
                .andExpect(status().isConflict());
        history().andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void keepsTheDeletionEvenThoughTheTicketIsHidden() throws Exception {
        mockMvc.perform(delete("/api/admin/tickets/" + id).with(bearer(token))).andExpect(status().isNoContent());

        history().andExpect(status().isNotFound());
        Integer deletions = jdbc.queryForObject(
                "SELECT count(*) FROM ticket_event e JOIN admin_user a ON a.id = e.admin_user_id"
                        + " WHERE e.ticket_id = ? AND e.type = 'DELETED' AND a.email = ?",
                Integer.class, id, AdminLogin.EMAIL);
        assertThat(deletions).isEqualTo(1);
    }

    @Test
    void needsALogin() throws Exception {
        mockMvc.perform(get("/api/admin/tickets/" + id + "/history")).andExpect(status().isUnauthorized());
    }
}
