package com.compweb.support_portal.comment;

import com.compweb.support_portal.TestcontainersConfiguration;
import com.compweb.support_portal.auth.AdminLogin;
import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.ticket.SupportTicket;
import com.compweb.support_portal.ticket.SupportTicketRepository;
import com.compweb.support_portal.ticket.TicketStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;

import static com.compweb.support_portal.auth.AdminLogin.bearer;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.attachments.storage-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class TicketCommentApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private SupportTicketRepository tickets;

    @Autowired
    private JdbcTemplate jdbc;

    private String token;

    @BeforeEach
    void emptyTablesAndLogIn() throws Exception {
        jdbc.execute("TRUNCATE ticket_event, ticket_comment, ticket_attachment, support_ticket RESTART IDENTITY");
        jdbc.update("DELETE FROM admin_user WHERE email <> ?", AdminLogin.EMAIL);
        token = AdminLogin.token(mockMvc);
    }

    @Test
    void addsAnInternalNote() throws Exception {
        Long id = saveTicket(TicketStatus.OPEN).getId();

        addComment(id, "INTERNAL_NOTE", "  Customer called, waiting for logs.  ")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id", notNullValue()))
                .andExpect(jsonPath("$.type").value("INTERNAL_NOTE"))
                .andExpect(jsonPath("$.body").value("Customer called, waiting for logs."))
                .andExpect(jsonPath("$.authorName").value("Test Admin"))
                .andExpect(jsonPath("$.createdAt", notNullValue()));

        listComments(id)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].type").value("INTERNAL_NOTE"));
    }

    @Test
    void addsAReplyToTheCustomer() throws Exception {
        Long id = saveTicket(TicketStatus.IN_PROGRESS).getId();

        addComment(id, "CUSTOMER_REPLY", "We restarted the server.\nPlease check again.")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.type").value("CUSTOMER_REPLY"))
                .andExpect(jsonPath("$.body").value("We restarted the server.\nPlease check again."))
                .andExpect(jsonPath("$.authorName").value("Test Admin"));

        assertEquals(1, commentCount(id, "CUSTOMER_REPLY"));
    }

    @Test
    void listsNotesAndRepliesOldestFirst() throws Exception {
        Long id = saveTicket(TicketStatus.OPEN).getId();
        addComment(id, "INTERNAL_NOTE", "first").andExpect(status().isCreated());
        addComment(id, "CUSTOMER_REPLY", "second").andExpect(status().isCreated());
        addComment(id, "INTERNAL_NOTE", "third").andExpect(status().isCreated());

        listComments(id)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].body", contains("first", "second", "third")))
                .andExpect(jsonPath("$[*].type", contains("INTERNAL_NOTE", "CUSTOMER_REPLY", "INTERNAL_NOTE")));
    }

    @Test
    void onlyListsTheCommentsOfThatTicket() throws Exception {
        Long first = saveTicket(TicketStatus.OPEN).getId();
        Long second = saveTicket(TicketStatus.OPEN).getId();
        addComment(first, "INTERNAL_NOTE", "about the first ticket").andExpect(status().isCreated());

        listComments(second).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void takesTheAuthorFromTheTokenNotTheBody() throws Exception {
        Long id = saveTicket(TicketStatus.OPEN).getId();
        jdbc.update("INSERT INTO admin_user (name, email, password_hash) VALUES ('Someone Else', 'other@compwebsol.in', 'x')");
        Long otherId = jdbc.queryForObject("SELECT id FROM admin_user WHERE email = 'other@compwebsol.in'", Long.class);

        String body = """
                {"type": "INTERNAL_NOTE", "body": "Signed by someone else?",
                 "authorName": "Someone Else", "adminUserId": %d, "author": {"id": %d}}
                """.formatted(otherId, otherId);
        perform(post("/api/admin/tickets/{id}/comments", id).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.authorName").value("Test Admin"));

        Long authorId = jdbc.queryForObject("SELECT admin_user_id FROM ticket_comment", Long.class);
        Long loggedInId = jdbc.queryForObject("SELECT id FROM admin_user WHERE email = ?", Long.class, AdminLogin.EMAIL);
        assertEquals(loggedInId, authorId);
    }

    @Test
    void rejectsAnEmptyBody() throws Exception {
        Long id = saveTicket(TicketStatus.OPEN).getId();

        addComment(id, "INTERNAL_NOTE", "   \n  ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.body", notNullValue()));
        assertEquals(0, commentCount(id, "INTERNAL_NOTE"));
    }

    @Test
    void rejectsABodyOver5000Characters() throws Exception {
        Long id = saveTicket(TicketStatus.OPEN).getId();

        addComment(id, "INTERNAL_NOTE", "x".repeat(5001))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.body", notNullValue()));
        addComment(id, "INTERNAL_NOTE", "x".repeat(5000)).andExpect(status().isCreated());
    }

    @Test
    void rejectsAMissingOrUnknownType() throws Exception {
        Long id = saveTicket(TicketStatus.OPEN).getId();

        perform(post("/api/admin/tickets/{id}/comments", id).contentType(MediaType.APPLICATION_JSON)
                .content("{\"body\": \"no type\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.type", notNullValue()));
        addComment(id, "SHOUT", "unknown type").andExpect(status().isBadRequest());
    }

    @Test
    void answers404ForAMissingTicket() throws Exception {
        addComment(9999L, "INTERNAL_NOTE", "hello").andExpect(status().isNotFound());
        listComments(9999L).andExpect(status().isNotFound());
    }

    @Test
    void answers404ForADeletedTicket() throws Exception {
        SupportTicket ticket = saveTicket(TicketStatus.OPEN);
        ticket.setDeletedAt(Instant.now());
        tickets.save(ticket);

        addComment(ticket.getId(), "INTERNAL_NOTE", "hello").andExpect(status().isNotFound());
        listComments(ticket.getId()).andExpect(status().isNotFound());
    }

    @Test
    void answers409ForAClosedTicket() throws Exception {
        SupportTicket ticket = saveTicket(TicketStatus.CLOSED);

        addComment(ticket.getId(), "INTERNAL_NOTE", "too late")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title").value("Ticket is closed"));
        addComment(ticket.getId(), "CUSTOMER_REPLY", "too late").andExpect(status().isConflict());
        assertEquals(0, commentCount(ticket.getId(), "INTERNAL_NOTE") + commentCount(ticket.getId(), "CUSTOMER_REPLY"));

        // Reading the history of a closed ticket is still allowed
        listComments(ticket.getId()).andExpect(status().isOk());
    }

    @Test
    void answers401WithoutAToken() throws Exception {
        Long id = saveTicket(TicketStatus.OPEN).getId();

        mockMvc.perform(post("/api/admin/tickets/{id}/comments", id).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\": \"INTERNAL_NOTE\", \"body\": \"hello\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/tickets/{id}/comments", id)).andExpect(status().isUnauthorized());
        assertEquals(0, commentCount(id, "INTERNAL_NOTE"));
    }

    private ResultActions addComment(Long ticketId, String type, String body) throws Exception {
        String json = "{\"type\": \"%s\", \"body\": %s}".formatted(type, jsonString(body));
        return perform(post("/api/admin/tickets/{id}/comments", ticketId)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions listComments(Long ticketId) throws Exception {
        return perform(get("/api/admin/tickets/{id}/comments", ticketId));
    }

    private ResultActions perform(MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.with(bearer(token)));
    }

    private int commentCount(Long ticketId, String type) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM ticket_comment WHERE ticket_id = ? AND type = ?",
                Integer.class, ticketId, type);
    }

    private SupportTicket saveTicket(TicketStatus status) {
        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNo("CW-20261210-%04d".formatted(tickets.count() + 1));
        ticket.setCustomerName("Rahul Sharma");
        ticket.setEmail("rahul@customer.com");
        ticket.setPriority(Priority.MEDIUM);
        ticket.setComplaintType(ComplaintType.COMPLAINT);
        ticket.setContactNo("+91 9876543210");
        ticket.setOrganizationName("Customer Pvt. Ltd.");
        ticket.setCloudUsername("cust123");
        ticket.setServerNameOrIp("srv-cx-01");
        ticket.setSubject("Server slow");
        ticket.setMessage("The application is running slow.");
        ticket.setStatus(status);
        return tickets.save(ticket);
    }

    // Enough escaping for the test bodies: quotes, backslashes and newlines
    private static String jsonString(String value) {
        return "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n") + "\"";
    }
}
