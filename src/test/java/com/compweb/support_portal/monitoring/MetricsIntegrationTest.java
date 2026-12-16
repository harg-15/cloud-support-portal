package com.compweb.support_portal.monitoring;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.compweb.support_portal.TestcontainersConfiguration;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "app.attachments.storage-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class MetricsIntegrationTest {

    private static final String TICKET = """
            {"customerName": "Rahul Sharma", "email": "rahul@customer.com", "priority": "HIGH",
             "complaintType": "REQUIREMENT", "contactNo": "+91 9876543210",
             "organizationName": "Customer Pvt. Ltd.", "cloudUsername": "cust123",
             "serverNameOrIp": "srv-cx-01", "subject": "New mailbox", "message": "Please add a mailbox."}
            """;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void prometheusReadsTicketAndRequestMetrics() throws Exception {
        mockMvc.perform(multipart("/api/tickets").file(new MockMultipartFile("ticket", "",
                        MediaType.APPLICATION_JSON_VALUE, TICKET.getBytes(StandardCharsets.UTF_8))))
                .andExpect(status().isCreated());

        // MockMvc calls come from 127.0.0.1, like Prometheus on the same machine
        mockMvc.perform(get("/actuator/prometheus"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("portal_tickets_received_total{")))
                .andExpect(content().string(containsString("priority=\"HIGH\"")))
                .andExpect(content().string(containsString("portal_emails_outbox{")))
                .andExpect(content().string(containsString("http_server_requests_seconds_bucket{")));
    }

    @Test
    void metricsAreRefusedFromTheInternet() throws Exception {
        mockMvc.perform(get("/actuator/prometheus").with(request -> {
                    request.setRemoteAddr("203.0.113.7");
                    return request;
                }))
                .andExpect(status().isUnauthorized());
    }
}
