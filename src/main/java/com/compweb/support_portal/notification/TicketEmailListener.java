package com.compweb.support_portal.notification;

import com.compweb.support_portal.ticket.TicketCreatedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Sends the two "ticket created" emails.
 *
 * AFTER_COMMIT: runs only once the ticket is really in the database, so a request that rolls
 * back never emails anyone. @Async: runs on the mail pool, so the customer gets the API response
 * without waiting for SMTP.
 */
@Component
public class TicketEmailListener {

    private static final Logger log = LoggerFactory.getLogger(TicketEmailListener.class);

    private final EmailService emailService;
    private final AppMailProperties properties;

    public TicketEmailListener(EmailService emailService, AppMailProperties properties) {
        this.emailService = emailService;
        this.properties = properties;
    }

    @Async(MailAsyncConfig.MAIL_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onTicketCreated(TicketCreatedEvent ticket) {
        if (!properties.enabled()) {
            return;
        }
        // Separate try blocks: if one email fails, the other is still sent
        try {
            emailService.sendCustomerConfirmation(ticket);
        } catch (RuntimeException ex) {
            logFailure("customer confirmation", ticket, ex);
        }
        try {
            emailService.sendBackofficeNotification(ticket);
        } catch (RuntimeException ex) {
            logFailure("back-office notification", ticket, ex);
        }
    }

    // The ticket is already saved, so a failure here is only logged. The reason is enough to act on;
    // the stack trace goes to debug, and the customer's message is never logged.
    private static void logFailure(String which, TicketCreatedEvent ticket, RuntimeException ex) {
        log.error("Could not send {} email for ticket {}: {}", which, ticket.ticketNo(), reason(ex));
        log.debug("Mail failure for ticket {}", ticket.ticketNo(), ex);
    }

    // Spring's mail exceptions repeat every nested cause over several lines. The deepest cause alone
    // says what went wrong (e.g. "java.net.ConnectException: Connection refused"), kept to one log line.
    private static String reason(Throwable ex) {
        return NestedExceptionUtils.getMostSpecificCause(ex).toString().replaceAll("\\s+", " ");
    }
}
