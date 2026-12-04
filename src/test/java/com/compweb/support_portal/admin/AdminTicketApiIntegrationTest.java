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
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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

    // --- PATCH /api/admin/tickets/{id}/status ---

    private ResultActions changeStatus(Long id, String json) throws Exception {
        return mockMvc.perform(patch("/api/admin/tickets/{id}/status", id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void allowedStatusChangeReturnsUpdatedTicket() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");

        changeStatus(ticket.getId(), "{\"status\": \"IN_PROGRESS\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.allowedNextStatuses", contains("RESOLVED")));

        assertEquals(TicketStatus.IN_PROGRESS, tickets.findById(ticket.getId()).orElseThrow().getStatus());
    }

    @Test
    void statusChangeThatSkipsAStepIs409AndChangesNothing() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");

        changeStatus(ticket.getId(), "{\"status\": \"RESOLVED\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title").value("Invalid status change"))
                .andExpect(jsonPath("$.detail").value("Cannot change status from OPEN to RESOLVED"));

        assertEquals(TicketStatus.OPEN, tickets.findById(ticket.getId()).orElseThrow().getStatus());
    }

    @Test
    void closedTicketCannotBeReopened() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma", TicketStatus.CLOSED, Priority.LOW);

        changeStatus(ticket.getId(), "{\"status\": \"OPEN\"}")
                .andExpect(status().isConflict());
    }

    @Test
    void statusChangeWithoutStatusIs400() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");

        changeStatus(ticket.getId(), "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.status").exists());
    }

    @Test
    void statusChangeToUnknownValueIs400WithAllowedValues() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");

        changeStatus(ticket.getId(), "{\"status\": \"DONE\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("IN_PROGRESS")));
    }

    @Test
    void statusChangeOfUnknownTicketIs404() throws Exception {
        changeStatus(999L, "{\"status\": \"IN_PROGRESS\"}")
                .andExpect(status().isNotFound());
    }

    // --- GET /api/admin/dashboard/summary ---

    @Test
    void dashboardCountsTicketsPerStatusAndSkipsDeletedOnes() throws Exception {
        saveTicket("CW-20261203-0001", "Rahul Sharma", TicketStatus.OPEN, Priority.LOW);
        saveTicket("CW-20261203-0002", "Priya Nair", TicketStatus.OPEN, Priority.HIGH);
        saveTicket("CW-20261203-0003", "Arjun Mehta", TicketStatus.IN_PROGRESS, Priority.MEDIUM);
        saveTicket("CW-20261203-0004", "Sneha Iyer", TicketStatus.CLOSED, Priority.LOW);
        SupportTicket deleted = saveTicket("CW-20261203-0005", "Vikram Rao", TicketStatus.OPEN, Priority.LOW);
        deleted.setDeletedAt(Instant.now());
        tickets.save(deleted);

        mockMvc.perform(get("/api/admin/dashboard/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(4))
                .andExpect(jsonPath("$.open").value(2))
                .andExpect(jsonPath("$.inProgress").value(1))
                .andExpect(jsonPath("$.resolved").value(0))
                .andExpect(jsonPath("$.closed").value(1));
    }

    @Test
    void dashboardWithNoTicketsIsAllZeros() throws Exception {
        mockMvc.perform(get("/api/admin/dashboard/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(0))
                .andExpect(jsonPath("$.open").value(0));
    }
}
