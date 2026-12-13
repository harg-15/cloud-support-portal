package com.compweb.support_portal.ratelimit;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.compweb.support_portal.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest(properties = {
        "app.rate-limit.enabled=true",
        "app.rate-limit.tickets-per-client=2/10m",
        "app.rate-limit.tickets-site-wide=4/1h",
        "app.rate-limit.login-failures-per-client=3/15m",
        "app.rate-limit.login-failures-per-account=5/1h",
        "app.rate-limit.status-lookups-per-client=3/10m",
        "app.attachments.storage-dir=target/test-uploads",
})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class RateLimitIntegrationTest {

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

    private ResultActions ticketFrom(String client) throws Exception {
        return mockMvc.perform(multipart("/api/tickets")
                .file(new MockMultipartFile("ticket", "", MediaType.APPLICATION_JSON_VALUE, TICKET.getBytes()))
                .with(request -> {
                    request.setRemoteAddr(client);
                    return request;
                }));
    }

    private ResultActions login(String email, String password, String client) throws Exception {
        return mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, password))
                .with(request -> {
                    request.setRemoteAddr(client);
                    return request;
                }));
    }

    // One test, in order: the site-wide bucket is shared, so splitting this up would make the steps depend on test order
    @Test
    void ticketsAreLimitedPerClientAndForTheWholeSite() throws Exception {
        ticketFrom("203.0.113.1").andExpect(status().isCreated());
        ticketFrom("203.0.113.1").andExpect(status().isCreated());

        ticketFrom("203.0.113.1")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "300"))
                .andExpect(jsonPath("$.title").value("Too many requests"))
                .andExpect(jsonPath("$.detail").value(
                        "You've sent several requests in a short time. Please wait about 5 minutes before sending another one."))
                .andExpect(jsonPath("$.retryAfterSeconds").value(300));

        // Someone else is unaffected, until the site as a whole reaches its limit (4 an hour)
        ticketFrom("203.0.113.2").andExpect(status().isCreated());
        ticketFrom("203.0.113.3").andExpect(status().isCreated());
        ticketFrom("203.0.113.4")
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.detail", containsString("unusual number of requests")))
                .andExpect(header().string("Retry-After", "900"));
    }

    @Test
    void failedLoginsLockOutThatClientEvenWithTheRightPassword() throws Exception {
        for (int i = 0; i < 3; i++) {
            login("admin@compwebsol.in", "wrong-password", "198.51.100.1").andExpect(status().isUnauthorized());
        }

        login("admin@compwebsol.in", "test-password", "198.51.100.1")
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.detail").value("Too many failed logins. Try again in about 5 minutes."))
                .andExpect(header().exists("Retry-After"));

        // The admin can still log in from their own machine
        login("admin@compwebsol.in", "test-password", "198.51.100.2").andExpect(status().isOk());
    }

    @Test
    void successfulLoginsDoNotCount() throws Exception {
        for (int i = 0; i < 6; i++) {
            login("admin@compwebsol.in", "test-password", "198.51.100.9").andExpect(status().isOk());
        }
    }

    @Test
    void guessingOneAccountFromManyAddressesIsLimitedToo() throws Exception {
        // An email that isn't an admin counts the same, so the limit can't reveal which emails exist
        for (int i = 1; i <= 5; i++) {
            login("someone@example.com", "guess-" + i, "192.0.2." + i).andExpect(status().isUnauthorized());
        }
        login("someone@example.com", "guess-6", "192.0.2.6")
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.detail", containsString("Too many failed logins")));
    }

    @Test
    void statusLookupsAreLimitedPerAddressFoundOrNot() throws Exception {
        for (int i = 1; i <= 3; i++) {
            lookUp("CW-20000101-000" + i, "198.51.100.30").andExpect(status().isNotFound());
        }
        lookUp("CW-20000101-0004", "198.51.100.30")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.detail", containsString("You've checked several times in a short time")));

        // Someone else isn't affected
        lookUp("CW-20000101-0005", "198.51.100.31").andExpect(status().isNotFound());
    }

    private ResultActions lookUp(String ticketNo, String client) throws Exception {
        return mockMvc.perform(post("/api/tickets/status")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"ticketNo\": \"%s\", \"email\": \"rahul@customer.com\"}".formatted(ticketNo))
                .with(request -> {
                    request.setRemoteAddr(client);
                    return request;
                }));
    }
}
