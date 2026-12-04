package com.compweb.support_portal.admin;

import com.compweb.support_portal.TestcontainersConfiguration;
import com.compweb.support_portal.attachment.TicketAttachment;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.attachments.storage-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AdminTicketApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private SupportTicketRepository tickets;

    @Autowired
    private JdbcTemplate jdbc;

    // Other test classes share this database, so start every test from empty tables
    @BeforeEach
    void emptyTables() {
        jdbc.execute("TRUNCATE ticket_attachment, support_ticket RESTART IDENTITY");
    }

    private SupportTicket saveTicket(String ticketNo, String customerName, TicketStatus status, Priority priority) {
        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNo(ticketNo);
        ticket.setCustomerName(customerName);
        ticket.setEmail(customerName.toLowerCase().replace(' ', '.') + "@customer.com");
        ticket.setPriority(priority);
        ticket.setComplaintType(ComplaintType.COMPLAINT);
        ticket.setContactNo("+91 9876543210");
        ticket.setOrganizationName("Customer Pvt. Ltd.");
        ticket.setCloudUsername("cust123");
        ticket.setServerNameOrIp("srv-cx-01");
        ticket.setSubject("Server slow for " + customerName);
        ticket.setMessage("The application is running slow.");
        ticket.setStatus(status);
        return tickets.save(ticket);
    }

    private SupportTicket saveTicket(String ticketNo, String customerName) {
        return saveTicket(ticketNo, customerName, TicketStatus.OPEN, Priority.LOW);
    }

    // --- GET /api/admin/tickets/{id} ---

    @Test
    void detailReturnsTicketWithAttachmentsAndAllowedMoves() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");
        TicketAttachment file = new TicketAttachment();
        file.setOriginalFileName("error.png");
        file.setStoredFileName("stored-error.png");
        file.setContentType("image/png");
        file.setSizeBytes(183_422);
        ticket.addAttachment(file);
        tickets.save(ticket);

        mockMvc.perform(get("/api/admin/tickets/{id}", ticket.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ticketNo").value("CW-20261203-0001"))
                .andExpect(jsonPath("$.customerName").value("Rahul Sharma"))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.allowedNextStatuses", containsInAnyOrder("IN_PROGRESS", "CLOSED")))
                .andExpect(jsonPath("$.attachments[0].originalFileName").value("error.png"))
                .andExpect(jsonPath("$.attachments[0].sizeBytes").value(183_422))
                .andExpect(jsonPath("$.attachments[0].storedFileName").doesNotExist())
                .andExpect(jsonPath("$.createdAt").exists());
    }

    @Test
    void detailOfUnknownTicketIs404() throws Exception {
        mockMvc.perform(get("/api/admin/tickets/{id}", 999))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Not found"))
                .andExpect(jsonPath("$.detail").value("Ticket 999 not found"));
    }

    @Test
    void detailOfSoftDeletedTicketIs404() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");
        ticket.setDeletedAt(Instant.now());
        tickets.save(ticket);

        mockMvc.perform(get("/api/admin/tickets/{id}", ticket.getId()))
                .andExpect(status().isNotFound());
    }

    @Test
    void detailWithNonNumericIdIs400() throws Exception {
        mockMvc.perform(get("/api/admin/tickets/abc"))
                .andExpect(status().isBadRequest());
    }
}
