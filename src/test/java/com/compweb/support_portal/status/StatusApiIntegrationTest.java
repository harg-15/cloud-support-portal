package com.compweb.support_portal.status;

import static com.compweb.support_portal.auth.AdminLogin.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.compweb.support_portal.TestcontainersConfiguration;
import com.compweb.support_portal.auth.AdminLogin;
import com.jayway.jsonpath.JsonPath;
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
class StatusApiIntegrationTest {

    private static final String TICKET = """
            {
              "customerName": "Rahul Sharma",
              "email": "Rahul@Customer.com",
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
    private JdbcTemplate jdbc;

    private String ticketNo;
    private Long id;
    private String admin;

    @BeforeEach
    void submitATicket() throws Exception {
        jdbc.execute("TRUNCATE ticket_event, ticket_comment, ticket_attachment, support_ticket RESTART IDENTITY");
        String body = mockMvc.perform(multipart("/api/tickets")
                        .file(new MockMultipartFile("ticket", "", MediaType.APPLICATION_JSON_VALUE, TICKET.getBytes())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        ticketNo = JsonPath.read(body, "$.ticketNo");
        id = jdbc.queryForObject("SELECT id FROM support_ticket WHERE ticket_no = ?", Long.class, ticketNo);
        admin = AdminLogin.token(mockMvc);
    }

    private ResultActions lookUp(String number, String email) throws Exception {
        return mockMvc.perform(post("/api/tickets/status").contentType(MediaType.APPLICATION_JSON)
                .content("{\"ticketNo\": \"%s\", \"email\": \"%s\"}".formatted(number, email)));
    }

    private void comment(String type, String text) throws Exception {
        mockMvc.perform(post("/api/admin/tickets/" + id + "/comments").with(bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\": \"%s\", \"body\": \"%s\"}".formatted(type, text)))
                .andExpect(status().isCreated());
    }

    @Test
    void showsTheStatusToTheCustomer() throws Exception {
        lookUp(ticketNo, "rahul@customer.com")
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.ticketNo").value(ticketNo))
                .andExpect(jsonPath("$.subject").value("Server Slow Performance"))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.createdAt").exists())
                .andExpect(jsonPath("$.lastUpdatedAt").exists())
                .andExpect(jsonPath("$.replies", hasSize(0)));
    }

    @Test
    void forgivesSpacesAndCase() throws Exception {
        lookUp("  " + ticketNo.toLowerCase() + " ", " RAHUL@customer.COM ").andExpect(status().isOk());
    }

    @Test
    void showsRepliesButNeverInternalNotes() throws Exception {
        comment("INTERNAL_NOTE", "Customer is on the old plan, check billing first.");
        comment("CUSTOMER_REPLY", "We have restarted the server. Please check again.");
        mockMvc.perform(patch("/api/admin/tickets/" + id + "/status").with(bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\": \"IN_PROGRESS\"}"))
                .andExpect(status().isOk());

        String body = lookUp(ticketNo, "rahul@customer.com")
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.replies", hasSize(1)))
                .andExpect(jsonPath("$.replies[0].body").value("We have restarted the server. Please check again."))
                .andExpect(jsonPath("$.replies[0].sentAt").exists())
                .andReturn().getResponse().getContentAsString();
        assertThat(body)
                .doesNotContain("billing")
                .doesNotContain("Test Admin")
                .doesNotContain("admin@compwebsol.in");
    }

    @Test
    void aWrongEmailLooksTheSameAsAWrongNumber() throws Exception {
        String wrongEmail = lookUp(ticketNo, "someone.else@customer.com")
                .andExpect(status().isNotFound())
                .andReturn().getResponse().getContentAsString();
        String wrongNumber = lookUp("CW-20000101-0001", "rahul@customer.com")
                .andExpect(status().isNotFound())
                .andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(wrongEmail, "$.detail"))
                .isEqualTo(JsonPath.<String>read(wrongNumber, "$.detail"))
                .isEqualTo(StatusService.NOT_FOUND);
    }

    @Test
    void aDeletedTicketCantBeFound() throws Exception {
        mockMvc.perform(delete("/api/admin/tickets/" + id).with(bearer(admin))).andExpect(status().isNoContent());
        lookUp(ticketNo, "rahul@customer.com").andExpect(status().isNotFound());
    }

    @Test
    void needsBothFields() throws Exception {
        lookUp("", "rahul@customer.com")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.ticketNo").exists());
        lookUp(ticketNo, "not-an-email")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists());
    }

    @Test
    void isOnlyAPost() throws Exception {
        mockMvc.perform(get("/api/tickets/status")).andExpect(status().isUnauthorized());
    }
}
