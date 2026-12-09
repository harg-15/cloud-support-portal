package com.compweb.support_portal.notification;

import com.compweb.support_portal.TestcontainersConfiguration;
import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.ticket.TicketService;
import com.compweb.support_portal.ticket.dto.CreateTicketRequest;
import com.icegreen.greenmail.junit5.GreenMailExtension;
import com.icegreen.greenmail.util.ServerSetup;
import com.jayway.jsonpath.JsonPath;
import jakarta.mail.Address;
import jakarta.mail.Message.RecipientType;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.extension.RegisterExtension;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Turns emails on and points the app at GreenMail, an SMTP server that runs inside the test
 * and keeps every message it receives so the test can read it back.
 */
@SpringBootTest(properties = "app.attachments.storage-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@TestPropertySource(properties = {
        "app.mail.enabled=true",
        "app.mail.from=CompWeb Support <no-reply@compwebsol.in>",
        "app.mail.backoffice=support-team@compwebsol.in",
        "spring.mail.host=127.0.0.1"
})
@ExtendWith(OutputCaptureExtension.class)
class EmailNotificationIntegrationTest {

    private static final String BACKOFFICE = "support-team@compwebsol.in";

    // A free port picked once for this class, so the test never clashes with a local SMTP server
    private static final int SMTP_PORT = freePort();

    // Started before and stopped after every test, so each test starts with an empty inbox
    @RegisterExtension
    static final GreenMailExtension greenMail =
            new GreenMailExtension(new ServerSetup(SMTP_PORT, "127.0.0.1", ServerSetup.PROTOCOL_SMTP));

    @DynamicPropertySource
    static void smtpPort(DynamicPropertyRegistry registry) {
        registry.add("spring.mail.port", () -> SMTP_PORT);
    }

    private static final String TICKET = """
            {
              "customerName": "Rahul Sharma",
              "email": "rahul@customer.com",
              "ccEmails": "it-team@customer.com, manager@customer.com",
              "priority": "HIGH",
              "complaintType": "PURCHASE_ORDER",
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

    @Autowired
    private TicketService ticketService;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Test
    void sendsCustomerConfirmationAndBackofficeNotification() throws Exception {
        String ticketNo = createTicket(TICKET);

        // One message per recipient: customer + 2 CC copies of the confirmation, 1 for the team
        await().atMost(Duration.ofSeconds(10)).until(() -> greenMail.getReceivedMessages().length == 4);
        Map<String, MimeMessage> bySubject = distinctBySubject(greenMail.getReceivedMessages());
        assertThat(bySubject).hasSize(2);

        MimeMessage customer = bySubject.get("[" + ticketNo + "] We received your request: Server Slow Performance");
        assertThat(customer).isNotNull();
        assertThat(addresses(customer.getRecipients(RecipientType.TO))).containsExactly("rahul@customer.com");
        assertThat(addresses(customer.getRecipients(RecipientType.CC)))
                .containsExactlyInAnyOrder("it-team@customer.com", "manager@customer.com");
        assertThat(addresses(customer.getFrom())).containsExactly("no-reply@compwebsol.in");
        assertThat(html(customer)).contains(ticketNo, "Rahul Sharma", "High", "Purchase order");

        MimeMessage backoffice = bySubject.get("[" + ticketNo + "] New Purchase order (High) from Customer Pvt. Ltd.");
        assertThat(backoffice).isNotNull();
        assertThat(addresses(backoffice.getRecipients(RecipientType.TO))).containsExactly(BACKOFFICE);
        assertThat(backoffice.getRecipients(RecipientType.CC)).isNull();
        assertThat(html(backoffice)).contains(ticketNo, "rahul@customer.com", "+91 9876543210", "cust123",
                "srv-cx-01", "The application is running slow.");
    }

    @Test
    void escapesHtmlFromTheCustomer() throws Exception {
        String ticketNo = createTicket(TICKET
                .replace("Server Slow Performance", "<script>alert('subject')</script>")
                .replace("The application is running slow.", "<img src=x onerror=alert(1)> & more"));

        await().atMost(Duration.ofSeconds(10)).until(() -> greenMail.getReceivedMessages().length == 4);
        for (MimeMessage message : distinctBySubject(greenMail.getReceivedMessages()).values()) {
            String html = html(message);
            assertThat(html).contains(ticketNo).doesNotContain("<script>", "<img");
            assertThat(html).contains("&lt;script&gt;alert(&#39;subject&#39;)&lt;/script&gt;");
        }
        MimeMessage backoffice = greenMail.getReceivedMessagesForDomain("compwebsol.in")[0];
        assertThat(html(backoffice)).contains("&lt;img src=x onerror=alert(1)&gt; &amp; more");
    }

    @Test
    void sendsNothingWhenValidationFails() throws Exception {
        mockMvc.perform(multipart("/api/tickets").file(ticketPart(TICKET.replace("rahul@customer.com", "not-an-email"))))
                .andExpect(status().isBadRequest());

        await().during(Duration.ofSeconds(2)).atMost(Duration.ofSeconds(3))
                .until(() -> greenMail.getReceivedMessages().length == 0);
    }

    @Test
    void sendsNothingWhenTheTransactionRollsBack() {
        // Same service call the controller makes, but inside a transaction that is then rolled back
        String ticketNo = new TransactionTemplate(transactionManager).execute(tx -> {
            String created = ticketService.create(request(), List.of()).ticketNo();
            tx.setRollbackOnly();
            return created;
        });

        await().during(Duration.ofSeconds(2)).atMost(Duration.ofSeconds(3))
                .until(() -> greenMail.getReceivedMessages().length == 0);
        assertThat(ticketCount(ticketNo)).isZero();
    }

    @Test
    void savesTheTicketWhenSmtpIsDown(CapturedOutput output) throws Exception {
        greenMail.stop();   // nothing listens on the SMTP port now: connection refused

        String ticketNo = createTicket(TICKET);   // still 201, checked in createTicket

        assertThat(ticketCount(ticketNo)).isEqualTo(1);
        await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(output.getOut())
                .contains("Could not send customer confirmation email for ticket " + ticketNo)
                .contains("Could not send back-office notification email for ticket " + ticketNo));
        assertThat(output.getOut()).doesNotContain("The application is running slow.");
    }

    private String createTicket(String json) throws Exception {
        String body = mockMvc.perform(multipart("/api/tickets").file(ticketPart(json)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.ticketNo");
    }

    private int ticketCount(String ticketNo) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM support_ticket WHERE ticket_no = ?", Integer.class, ticketNo);
    }

    private static MockMultipartFile ticketPart(String json) {
        return new MockMultipartFile("ticket", "", MediaType.APPLICATION_JSON_VALUE,
                json.getBytes(StandardCharsets.UTF_8));
    }

    private static CreateTicketRequest request() {
        return new CreateTicketRequest("Rahul Sharma", "rahul@customer.com", null, Priority.LOW,
                ComplaintType.COMPLAINT, "+91 9876543210", "Customer Pvt. Ltd.", "cust123", "srv-cx-01",
                "Rolled back", "This ticket is never committed.");
    }

    // GreenMail stores a copy per recipient; one entry per distinct email is easier to check
    private static Map<String, MimeMessage> distinctBySubject(MimeMessage[] messages) {
        return Arrays.stream(messages).collect(Collectors.toMap(EmailNotificationIntegrationTest::subject,
                Function.identity(), (first, copy) -> first));
    }

    private static String subject(MimeMessage message) {
        try {
            return message.getSubject();
        } catch (MessagingException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static String html(MimeMessage message) throws Exception {
        assertThat(message.getContentType()).startsWith("text/html").containsIgnoringCase("charset=UTF-8");
        return (String) message.getContent();
    }

    private static Collection<String> addresses(Address[] addresses) {
        return Arrays.stream(addresses).map(a -> ((InternetAddress) a).getAddress()).toList();
    }

    private static int freePort() {
        try (ServerSocket socket = new ServerSocket(0)) {
            return socket.getLocalPort();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }
}
