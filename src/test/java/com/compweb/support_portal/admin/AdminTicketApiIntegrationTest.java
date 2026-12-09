package com.compweb.support_portal.admin;

import com.compweb.support_portal.TestcontainersConfiguration;
import com.compweb.support_portal.attachment.TicketAttachment;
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

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static com.compweb.support_portal.auth.AdminLogin.bearer;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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

    private String token;

    // Other test classes share this database, so start every test from empty tables
    @BeforeEach
    void emptyTablesAndLogIn() throws Exception {
        jdbc.execute("TRUNCATE ticket_attachment, support_ticket RESTART IDENTITY");
        token = AdminLogin.token(mockMvc);
    }

    /** Every admin request goes out with the logged-in admin's token. */
    private ResultActions perform(MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.with(bearer(token)));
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

        perform(get("/api/admin/tickets/{id}", ticket.getId()))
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
        perform(get("/api/admin/tickets/{id}", 999))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Not found"))
                .andExpect(jsonPath("$.detail").value("Ticket 999 not found"));
    }

    @Test
    void detailOfSoftDeletedTicketIs404() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");
        ticket.setDeletedAt(Instant.now());
        tickets.save(ticket);

        perform(get("/api/admin/tickets/{id}", ticket.getId()))
                .andExpect(status().isNotFound());
    }

    @Test
    void detailWithNonNumericIdIs400() throws Exception {
        perform(get("/api/admin/tickets/abc"))
                .andExpect(status().isBadRequest());
    }

    // --- PUT /api/admin/tickets/{id} ---

    /** A valid edit body: every editable field, with messy input the server must clean up. */
    private static final String EDIT_JSON = """
            {
              "customerName": "  Rahul K. Sharma  ",
              "email": "  Rahul.Sharma@Customer.com ",
              "ccEmails": "Ops@Customer.com, ops@customer.com , it@customer.com",
              "priority": "HIGH",
              "complaintType": "REQUIREMENT",
              "contactNo": " +91 9123456780 ",
              "organizationName": "Customer Pvt. Ltd. (Pune)",
              "cloudUsername": "cust456",
              "serverNameOrIp": "10.0.0.15",
              "subject": "  Need more storage  ",
              "message": "Please add 100 GB.\\nThanks."
            }
            """;

    private ResultActions editTicket(Long id, String json) throws Exception {
        return perform(put("/api/admin/tickets/{id}", id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void editReplacesFieldsCleansThemAndKeepsNumberAndStatus() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma", TicketStatus.IN_PROGRESS, Priority.LOW);

        editTicket(ticket.getId(), EDIT_JSON)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ticketNo").value("CW-20261203-0001"))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.customerName").value("Rahul K. Sharma"))
                .andExpect(jsonPath("$.email").value("rahul.sharma@customer.com"))
                .andExpect(jsonPath("$.ccEmails").value("ops@customer.com,it@customer.com"))
                .andExpect(jsonPath("$.priority").value("HIGH"))
                .andExpect(jsonPath("$.complaintType").value("REQUIREMENT"))
                .andExpect(jsonPath("$.contactNo").value("+91 9123456780"))
                .andExpect(jsonPath("$.subject").value("Need more storage"))
                .andExpect(jsonPath("$.message").value("Please add 100 GB.\nThanks."));

        SupportTicket saved = tickets.findById(ticket.getId()).orElseThrow();
        assertEquals("10.0.0.15", saved.getServerNameOrIp());
        assertEquals(Priority.HIGH, saved.getPriority());
    }

    @Test
    void editWithEmptyCcClearsTheCcList() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");
        ticket.setCcEmails("old@customer.com");
        tickets.save(ticket);

        editTicket(ticket.getId(), EDIT_JSON.replace("Ops@Customer.com, ops@customer.com , it@customer.com", ""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ccEmails").doesNotExist());

        assertNull(tickets.findById(ticket.getId()).orElseThrow().getCcEmails());
    }

    @Test
    void editWithInvalidFieldsIs400AndChangesNothing() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");
        String invalid = EDIT_JSON
                .replace("  Rahul.Sharma@Customer.com ", "not-an-email")
                .replace("  Need more storage  ", "");

        editTicket(ticket.getId(), invalid)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.subject").exists());

        assertEquals("Rahul Sharma", tickets.findById(ticket.getId()).orElseThrow().getCustomerName());
    }

    @Test
    void editOfClosedTicketIs409() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma", TicketStatus.CLOSED, Priority.LOW);

        editTicket(ticket.getId(), EDIT_JSON)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title").value("Ticket is closed"))
                .andExpect(jsonPath("$.detail").value("Ticket CW-20261203-0001 is closed and can't be edited"));

        assertEquals("Rahul Sharma", tickets.findById(ticket.getId()).orElseThrow().getCustomerName());
    }

    @Test
    void editOfUnknownTicketIs404() throws Exception {
        editTicket(999L, EDIT_JSON)
                .andExpect(status().isNotFound());
    }

    // --- DELETE /api/admin/tickets/{id} ---

    @Test
    void deleteHidesTheTicketEverywhereButKeepsTheRow() throws Exception {
        SupportTicket deleted = saveTicket("CW-20261203-0001", "Rahul Sharma");
        saveTicket("CW-20261203-0002", "Priya Nair");

        perform(delete("/api/admin/tickets/{id}", deleted.getId()))
                .andExpect(status().isNoContent());

        perform(get("/api/admin/tickets/{id}", deleted.getId()))
                .andExpect(status().isNotFound());
        perform(get("/api/admin/tickets"))
                .andExpect(jsonPath("$.page.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].ticketNo").value("CW-20261203-0002"));
        perform(get("/api/admin/dashboard/summary"))
                .andExpect(jsonPath("$.total").value(1));

        // Soft delete: the row is still there, only marked
        assertNotNull(tickets.findById(deleted.getId()).orElseThrow().getDeletedAt());
    }

    @Test
    void deletingTwiceIs404() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");

        perform(delete("/api/admin/tickets/{id}", ticket.getId())).andExpect(status().isNoContent());
        perform(delete("/api/admin/tickets/{id}", ticket.getId())).andExpect(status().isNotFound());
    }

    @Test
    void deletedTicketCannotBeEdited() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");
        perform(delete("/api/admin/tickets/{id}", ticket.getId())).andExpect(status().isNoContent());

        editTicket(ticket.getId(), EDIT_JSON)
                .andExpect(status().isNotFound());
    }

    @Test
    void editAndDeleteNeedALogin() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");

        mockMvc.perform(delete("/api/admin/tickets/{id}", ticket.getId()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/admin/tickets/{id}", ticket.getId())
                        .contentType(MediaType.APPLICATION_JSON).content(EDIT_JSON))
                .andExpect(status().isUnauthorized());

        assertNull(tickets.findById(ticket.getId()).orElseThrow().getDeletedAt());
    }

    // --- PATCH /api/admin/tickets/{id}/status ---

    private ResultActions changeStatus(Long id, String json) throws Exception {
        return perform(patch("/api/admin/tickets/{id}/status", id)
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

        perform(get("/api/admin/dashboard/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(4))
                .andExpect(jsonPath("$.open").value(2))
                .andExpect(jsonPath("$.inProgress").value(1))
                .andExpect(jsonPath("$.resolved").value(0))
                .andExpect(jsonPath("$.closed").value(1));
    }

    @Test
    void dashboardWithNoTicketsIsAllZeros() throws Exception {
        perform(get("/api/admin/dashboard/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(0))
                .andExpect(jsonPath("$.open").value(0));
    }

    // --- GET /api/admin/tickets ---

    /** Sets created_at directly: Hibernate fills it on insert, so tests can't choose it otherwise. */
    private void setCreatedAt(SupportTicket ticket, String instant) {
        jdbc.update("UPDATE support_ticket SET created_at = ?::timestamptz WHERE id = ?", instant, ticket.getId());
    }

    @Test
    void listShowsNewestFirstWithPageMetadata() throws Exception {
        SupportTicket older = saveTicket("CW-20261201-0001", "Rahul Sharma");
        SupportTicket newer = saveTicket("CW-20261203-0001", "Priya Nair");
        setCreatedAt(older, "2026-12-01T09:00:00Z");
        setCreatedAt(newer, "2026-12-03T09:00:00Z");

        perform(get("/api/admin/tickets"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].ticketNo", contains("CW-20261203-0001", "CW-20261201-0001")))
                .andExpect(jsonPath("$.content[0].customerName").value("Priya Nair"))
                .andExpect(jsonPath("$.content[0].attachmentCount").value(0))
                .andExpect(jsonPath("$.content[0].message").doesNotExist())
                .andExpect(jsonPath("$.page.size").value(20))
                .andExpect(jsonPath("$.page.number").value(0))
                .andExpect(jsonPath("$.page.totalElements").value(2))
                .andExpect(jsonPath("$.page.totalPages").value(1));
    }

    @Test
    void listCountsAttachmentsPerTicket() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");
        for (int i = 1; i <= 2; i++) {
            TicketAttachment file = new TicketAttachment();
            file.setOriginalFileName("shot" + i + ".png");
            file.setStoredFileName("stored-shot" + i + ".png");
            file.setContentType("image/png");
            file.setSizeBytes(1000);
            ticket.addAttachment(file);
        }
        tickets.save(ticket);
        saveTicket("CW-20261203-0002", "Priya Nair");

        perform(get("/api/admin/tickets").param("sort", "ticketNo,asc"))
                .andExpect(jsonPath("$.content[0].attachmentCount").value(2))
                .andExpect(jsonPath("$.content[1].attachmentCount").value(0));
    }

    @Test
    void listFiltersByStatusAndPriority() throws Exception {
        saveTicket("CW-20261203-0001", "Rahul Sharma", TicketStatus.OPEN, Priority.HIGH);
        saveTicket("CW-20261203-0002", "Priya Nair", TicketStatus.OPEN, Priority.LOW);
        saveTicket("CW-20261203-0003", "Arjun Mehta", TicketStatus.IN_PROGRESS, Priority.HIGH);

        perform(get("/api/admin/tickets").param("status", "OPEN"))
                .andExpect(jsonPath("$.page.totalElements").value(2));

        perform(get("/api/admin/tickets").param("status", "OPEN").param("priority", "HIGH"))
                .andExpect(jsonPath("$.page.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].ticketNo").value("CW-20261203-0001"));
    }

    @Test
    void searchMatchesNameEmailTicketNoAndSubjectIgnoringCase() throws Exception {
        saveTicket("CW-20261203-0001", "Rahul Sharma");
        saveTicket("CW-20261203-0002", "Priya Nair");

        perform(get("/api/admin/tickets").param("search", "SHARMA"))
                .andExpect(jsonPath("$.content[*].ticketNo", contains("CW-20261203-0001")));
        perform(get("/api/admin/tickets").param("search", "priya.nair@"))
                .andExpect(jsonPath("$.content[*].ticketNo", contains("CW-20261203-0002")));
        perform(get("/api/admin/tickets").param("search", "cw-20261203-0002"))
                .andExpect(jsonPath("$.content[*].ticketNo", contains("CW-20261203-0002")));
        perform(get("/api/admin/tickets").param("search", "slow for rahul"))
                .andExpect(jsonPath("$.content[*].ticketNo", contains("CW-20261203-0001")));
    }

    @Test
    void searchTreatsPercentAsText() throws Exception {
        saveTicket("CW-20261203-0001", "Rahul Sharma");

        perform(get("/api/admin/tickets").param("search", "%"))
                .andExpect(jsonPath("$.page.totalElements").value(0));
    }

    @Test
    void listSkipsSoftDeletedTickets() throws Exception {
        saveTicket("CW-20261203-0001", "Rahul Sharma");
        SupportTicket deleted = saveTicket("CW-20261203-0002", "Priya Nair");
        deleted.setDeletedAt(Instant.now());
        tickets.save(deleted);

        perform(get("/api/admin/tickets"))
                .andExpect(jsonPath("$.page.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].ticketNo").value("CW-20261203-0001"));
    }

    @Test
    void listPagesAndSorts() throws Exception {
        for (int i = 1; i <= 5; i++) {
            saveTicket("CW-20261203-000" + i, "Customer " + i);
        }

        perform(get("/api/admin/tickets")
                        .param("page", "1").param("size", "2").param("sort", "ticketNo,asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].ticketNo", contains("CW-20261203-0003", "CW-20261203-0004")))
                .andExpect(jsonPath("$.page.size").value(2))
                .andExpect(jsonPath("$.page.number").value(1))
                .andExpect(jsonPath("$.page.totalElements").value(5))
                .andExpect(jsonPath("$.page.totalPages").value(3));
    }

    @Test
    void pageSizeIsCappedAt100() throws Exception {
        perform(get("/api/admin/tickets").param("size", "5000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.size").value(100));
    }

    @Test
    void sortingOnAFieldOutsideTheWhitelistIs400() throws Exception {
        perform(get("/api/admin/tickets").param("sort", "message,asc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Bad request"))
                .andExpect(jsonPath("$.detail").value(containsString("Cannot sort by 'message'")));
    }

    @Test
    void unknownStatusFilterIs400() throws Exception {
        perform(get("/api/admin/tickets").param("status", "DONE"))
                .andExpect(status().isBadRequest());
    }

    // --- GET /api/admin/tickets/{id}/attachments/{attachmentId} ---

    private static final byte[] PNG_BYTES = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3};

    /** Saves a ticket with one PNG whose bytes are really on disk, in the test storage folder. */
    private SupportTicket saveTicketWithPng(String ticketNo, String storedName) throws Exception {
        Path folder = Path.of("target/test-uploads");
        Files.createDirectories(folder);
        Files.write(folder.resolve(storedName), PNG_BYTES);

        SupportTicket ticket = saveTicket(ticketNo, "Rahul Sharma");
        TicketAttachment file = new TicketAttachment();
        file.setOriginalFileName("error screenshot.png");
        file.setStoredFileName(storedName);
        file.setContentType("image/png");
        file.setSizeBytes(PNG_BYTES.length);
        ticket.addAttachment(file);
        return tickets.save(ticket);
    }

    @Test
    void attachmentIsServedWithItsTypeAndName() throws Exception {
        SupportTicket ticket = saveTicketWithPng("CW-20261203-0001", "admin-test-1.png");
        Long attachmentId = ticket.getAttachments().getFirst().getId();

        perform(get("/api/admin/tickets/{id}/attachments/{attachmentId}", ticket.getId(), attachmentId))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(PNG_BYTES))
                .andExpect(header().string("Content-Disposition", containsString("inline")))
                .andExpect(header().string("Content-Disposition", containsString("error")))
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    @Test
    void attachmentOfAnotherTicketIs404() throws Exception {
        SupportTicket withFile = saveTicketWithPng("CW-20261203-0001", "admin-test-2.png");
        SupportTicket other = saveTicket("CW-20261203-0002", "Priya Nair");
        Long attachmentId = withFile.getAttachments().getFirst().getId();

        perform(get("/api/admin/tickets/{id}/attachments/{attachmentId}", other.getId(), attachmentId))
                .andExpect(status().isNotFound());
    }

    @Test
    void unknownAttachmentIs404() throws Exception {
        SupportTicket ticket = saveTicket("CW-20261203-0001", "Rahul Sharma");

        perform(get("/api/admin/tickets/{id}/attachments/{attachmentId}", ticket.getId(), 999))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Attachment 999 not found"));
    }

    @Test
    void attachmentWhoseFileIsGoneIs404() throws Exception {
        SupportTicket ticket = saveTicketWithPng("CW-20261203-0001", "admin-test-3.png");
        Files.delete(Path.of("target/test-uploads/admin-test-3.png"));
        Long attachmentId = ticket.getAttachments().getFirst().getId();

        perform(get("/api/admin/tickets/{id}/attachments/{attachmentId}", ticket.getId(), attachmentId))
                .andExpect(status().isNotFound());
    }
}
