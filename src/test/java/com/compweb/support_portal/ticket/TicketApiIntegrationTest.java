package com.compweb.support_portal.ticket;

import com.compweb.support_portal.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.attachments.storage-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class TicketApiIntegrationTest {

    private static final String VALID_TICKET = """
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

    // The first bytes of a real PNG, then some padding
    private static final byte[] PNG_BYTES = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0};

    @Autowired
    private MockMvc mockMvc;

    private static MockMultipartFile ticketPart(String json) {
        return new MockMultipartFile("ticket", "", MediaType.APPLICATION_JSON_VALUE,
                json.getBytes(StandardCharsets.UTF_8));
    }

    private static MockMultipartFile png(String name) {
        return new MockMultipartFile("files", name, "image/png", PNG_BYTES);
    }

    private static MockMultipartHttpServletRequestBuilder createTicket(String json) {
        return (MockMultipartHttpServletRequestBuilder) multipart("/api/tickets").file(ticketPart(json));
    }

    @Test
    void createsTicketWithoutAttachments() throws Exception {
        mockMvc.perform(createTicket(VALID_TICKET))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ticketNo").value(matchesPattern("CW-\\d{8}-\\d{4}")))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.attachmentCount").value(0));
    }

    @Test
    void createsTicketWithPngAttachment() throws Exception {
        mockMvc.perform(createTicket(VALID_TICKET).file(png("screenshot.png")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.attachmentCount").value(1));
    }

    @Test
    void rejectsTextFileDisguisedAsPng() throws Exception {
        MockMultipartFile fake = new MockMultipartFile("files", "virus.png", "image/png",
                "not really an image".getBytes(StandardCharsets.UTF_8));

        mockMvc.perform(createTicket(VALID_TICKET).file(fake))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Invalid attachment"));
    }

    @Test
    void rejectsMoreThanFiveFiles() throws Exception {
        MockMultipartHttpServletRequestBuilder request = createTicket(VALID_TICKET);
        for (int i = 1; i <= 6; i++) {
            request.file(png("shot" + i + ".png"));
        }
        mockMvc.perform(request)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Maximum 5 files")));
    }

    @Test
    void rejectsAttachmentsOverTenMegabytesInTotal() throws Exception {
        byte[] big = Arrays.copyOf(PNG_BYTES, 5_500_000);   // valid PNG header, ~5.5 MB
        mockMvc.perform(createTicket(VALID_TICKET)
                        .file(new MockMultipartFile("files", "a.png", "image/png", big))
                        .file(new MockMultipartFile("files", "b.png", "image/png", big)))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.detail").value("Attachments exceed 10 MB in total"));
    }

    @Test
    void rejectsInvalidEmailWithFieldError() throws Exception {
        mockMvc.perform(createTicket(VALID_TICKET.replace("rahul@customer.com", "not-an-email")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists());
    }

    @Test
    void rejectsUnknownPriorityWithAllowedValues() throws Exception {
        mockMvc.perform(createTicket(VALID_TICKET.replace("\"LOW\"", "\"URGENT\"")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("priority")));
    }
}
