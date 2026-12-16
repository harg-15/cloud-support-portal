package com.compweb.support_portal.notification;

import com.compweb.support_portal.TestcontainersConfiguration;
import com.compweb.support_portal.auth.AdminLogin;
import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.ticket.SupportTicket;
import com.compweb.support_portal.ticket.SupportTicketRepository;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.extension.RegisterExtension;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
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
import static com.compweb.support_portal.auth.AdminLogin.bearer;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Turns emails on and points the app at GreenMail, an SMTP server that runs inside the test
 * and keeps every message it receives so the test can read it back. Covers the "ticket created"
 * emails and the replies to customers.
 */
@SpringBootTest(properties = "app.attachments.storage-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@TestPropertySource(properties = {
        "app.mail.enabled=true",
        "app.mail.from=CompWeb Support <no-reply@compwebsol.in>",
        "app.mail.backoffice=support-team@compwebsol.in",
        "app.mail.reply-to=support-team@compwebsol.in",
        "spring.mail.host=127.0.0.1",
        // Short delays, so the retry tests take seconds
        "app.mail.retry-delays=1s,2s",
        "app.mail.relay-interval=200ms"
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

    @Autowired
    private SupportTicketRepository tickets;

    @Autowired
    private OutboxEmailRepository outbox;

    @Autowired
    private RabbitTemplate rabbit;

    // Emails still retrying from an earlier test are skipped once their row is gone
    @BeforeEach
    void emptyOutbox() {
        jdbc.update("DELETE FROM email_outbox");
    }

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
        assertThat(addresses(customer.getReplyTo())).containsExactly(BACKOFFICE);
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
        assertThat(outbox.count()).isZero();   // the emails were rolled back with the ticket
    }

    @Test
    void retriesUntilTheMailServerIsBack(CapturedOutput output) throws Exception {
        greenMail.stop();
        String ticketNo = createTicket(TICKET);
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> assertThat(output.getOut())
                .contains("Could not send customer confirmation email for ticket " + ticketNo + " (attempt 1), trying again in 1s"));

        greenMail.start();

        await().atMost(Duration.ofSeconds(15)).until(() -> greenMail.getReceivedMessages().length == 4);
        assertThat(outbox.findByTicketNoOrderById(ticketNo)).hasSize(2).allSatisfy(email -> {
            assertThat(email.getStatus()).isEqualTo(EmailStatus.SENT);
            assertThat(email.getAttempts()).isGreaterThan(1);
            assertThat(email.getLastError()).isNull();
            assertThat(email.getSentAt()).isNotNull();
        });
    }

    @Test
    void givesUpAfterTheLastRetry(CapturedOutput output) throws Exception {
        greenMail.stop();
        String ticketNo = createTicket(TICKET);

        // The first attempt, then one after each of the two retry delays
        await().atMost(Duration.ofSeconds(20)).until(() -> outbox.findByTicketNoOrderById(ticketNo).stream()
                .allMatch(email -> email.getStatus() == EmailStatus.FAILED));
        assertThat(outbox.findByTicketNoOrderById(ticketNo)).allSatisfy(email -> {
            assertThat(email.getAttempts()).isEqualTo(3);
            assertThat(email.getLastError()).contains("ConnectException");
        });
        assertThat(output.getOut())
                .contains("Gave up on customer confirmation email for ticket " + ticketNo + " after 3 attempts")
                .contains("Gave up on back-office notification email for ticket " + ticketNo + " after 3 attempts")
                .doesNotContain("The application is running slow.");

        // Parked in email.failed, to look at in the RabbitMQ management UI
        List<String> parked = new java.util.ArrayList<>();
        await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> {
            Object id = rabbit.receiveAndConvert(EmailQueues.FAILED);
            if (id != null) {
                parked.add(id.toString());
            }
            assertThat(parked).containsAll(outbox.findByTicketNoOrderById(ticketNo).stream()
                    .map(email -> email.getId().toString()).toList());
        });
    }

    @Test
    void sendsEachEmailOnceWhenRabbitDeliversItTwice() throws Exception {
        String ticketNo = createTicket(TICKET);
        await().atMost(Duration.ofSeconds(10)).until(() -> greenMail.getReceivedMessages().length == 4);

        for (OutboxEmail email : outbox.findByTicketNoOrderById(ticketNo)) {
            rabbit.convertAndSend("", EmailQueues.SEND, email.getId().toString());
        }

        await().during(Duration.ofSeconds(2)).atMost(Duration.ofSeconds(3))
                .until(() -> greenMail.getReceivedMessages().length == 4);
    }

    @Test
    void sendsAgainAnEmailRabbitLost() throws Exception {
        // As if RabbitMQ lost the message: queued, and due long ago
        jdbc.update("""
                INSERT INTO email_outbox (kind, ticket_no, to_address, subject, body, status, due_at)
                VALUES ('CUSTOMER_REPLY', 'CW-20261213-0099', 'rahul@customer.com', 'Lost reply', '<p>Hello</p>',
                        'QUEUED', now() - interval '1 hour')""");

        await().atMost(Duration.ofSeconds(10)).until(() -> greenMail.getReceivedMessages().length == 1);
        assertThat(greenMail.getReceivedMessages()[0].getSubject()).isEqualTo("Lost reply");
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

    @Test
    void sendsEachReplyToTheCustomerOnce() throws Exception {
        SupportTicket ticket = saveTicket();

        addComment(ticket, "CUSTOMER_REPLY", "We restarted the server.\\nPlease check again.");

        // One email: a copy for the customer and each CC address, and none for the support team
        await().atMost(Duration.ofSeconds(10)).until(() -> greenMail.getReceivedMessages().length == 3);
        await().during(Duration.ofSeconds(2)).atMost(Duration.ofSeconds(3))
                .until(() -> greenMail.getReceivedMessages().length == 3);
        Map<String, MimeMessage> bySubject = distinctBySubject(greenMail.getReceivedMessages());
        assertThat(bySubject).containsOnlyKeys("[" + ticket.getTicketNo() + "] Reply to your request: Server Slow Performance");

        MimeMessage reply = bySubject.values().iterator().next();
        assertThat(addresses(reply.getRecipients(RecipientType.TO))).containsExactly("rahul@customer.com");
        assertThat(addresses(reply.getRecipients(RecipientType.CC)))
                .containsExactlyInAnyOrder("it-team@customer.com", "manager@customer.com");
        assertThat(addresses(reply.getFrom())).containsExactly("no-reply@compwebsol.in");
        assertThat(addresses(reply.getReplyTo())).containsExactly(BACKOFFICE);
        // SMTP sends line breaks as CRLF
        assertThat(html(reply).replace("\r\n", "\n")).contains("Rahul Sharma",
                "We restarted the server.\nPlease check again.", "Test Admin", ticket.getTicketNo());
        assertThat(greenMail.getReceivedMessagesForDomain("compwebsol.in")).isEmpty();
    }

    @Test
    void neverEmailsAnInternalNote() throws Exception {
        SupportTicket ticket = saveTicket();

        addComment(ticket, "INTERNAL_NOTE", "Customer seems upset, handle with care.");

        await().during(Duration.ofSeconds(2)).atMost(Duration.ofSeconds(3))
                .until(() -> greenMail.getReceivedMessages().length == 0);
    }

    @Test
    void escapesHtmlInTheReply() throws Exception {
        SupportTicket ticket = saveTicket();

        addComment(ticket, "CUSTOMER_REPLY", "<script>alert('x')</script> & <b>done</b>");

        await().atMost(Duration.ofSeconds(10)).until(() -> greenMail.getReceivedMessages().length == 3);
        String html = html(greenMail.getReceivedMessages()[0]);
        assertThat(html).doesNotContain("<script>", "<b>done</b>")
                .contains("&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt; &amp; &lt;b&gt;done&lt;/b&gt;");
    }

    @Test
    void keepsTheReplyWhenSmtpIsDown(CapturedOutput output) throws Exception {
        greenMail.stop();
        SupportTicket ticket = saveTicket();

        addComment(ticket, "CUSTOMER_REPLY", "A reply nobody receives.");   // still 201

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM ticket_comment WHERE ticket_id = ?",
                Integer.class, ticket.getId())).isEqualTo(1);
        await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(output.getOut())
                .contains("Could not send customer reply email for ticket " + ticket.getTicketNo()));
        assertThat(output.getOut()).doesNotContain("A reply nobody receives.");
    }

    private void addComment(SupportTicket ticket, String type, String body) throws Exception {
        String json = "{\"type\": \"%s\", \"body\": \"%s\"}".formatted(type, body.replace("\"", "\\\""));
        mockMvc.perform(post("/api/admin/tickets/{id}/comments", ticket.getId())
                        .with(bearer(AdminLogin.token(mockMvc)))
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isCreated());
    }

    // Saved directly, so creating it sends no emails and each test starts from an empty inbox
    private SupportTicket saveTicket() {
        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNo("CW-20261210-%04d".formatted(9000 + tickets.count()));
        ticket.setCustomerName("Rahul Sharma");
        ticket.setEmail("rahul@customer.com");
        ticket.setCcEmails("it-team@customer.com,manager@customer.com");
        ticket.setPriority(Priority.HIGH);
        ticket.setComplaintType(ComplaintType.COMPLAINT);
        ticket.setContactNo("+91 9876543210");
        ticket.setOrganizationName("Customer Pvt. Ltd.");
        ticket.setCloudUsername("cust123");
        ticket.setServerNameOrIp("srv-cx-01");
        ticket.setSubject("Server Slow Performance");
        ticket.setMessage("The application is running slow.");
        return tickets.save(ticket);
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
