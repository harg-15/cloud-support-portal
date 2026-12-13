package com.compweb.support_portal.notification;

import com.compweb.support_portal.comment.CustomerReplyEvent;
import com.compweb.support_portal.ticket.TicketCreatedEvent;
import java.time.Clock;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes the emails for a new ticket or a reply into the outbox, in the transaction that saves
 * the ticket or reply. Both are saved, or neither: a ticket can't end up without its emails, and
 * a rolled-back request never emails anyone. {@link OutboxRelay} takes it from there.
 */
@Component
public class EmailOutbox {

    private final OutboxEmailRepository outbox;
    private final EmailService emails;
    private final AppMailProperties properties;
    private final Clock clock;

    public EmailOutbox(OutboxEmailRepository outbox, EmailService emails, AppMailProperties properties, Clock clock) {
        this.outbox = outbox;
        this.emails = emails;
        this.properties = properties;
        this.clock = clock;
    }

    // MANDATORY: fails loudly if someone ever publishes these events outside a transaction
    @EventListener
    @Transactional(propagation = Propagation.MANDATORY)
    public void onTicketCreated(TicketCreatedEvent ticket) {
        if (properties.enabled()) {
            add(EmailKind.CUSTOMER_CONFIRMATION, ticket.ticketNo(), emails.customerConfirmation(ticket));
            add(EmailKind.BACKOFFICE_NOTIFICATION, ticket.ticketNo(), emails.backofficeNotification(ticket));
        }
    }

    @EventListener
    @Transactional(propagation = Propagation.MANDATORY)
    public void onCustomerReply(CustomerReplyEvent reply) {
        if (properties.enabled()) {
            add(EmailKind.CUSTOMER_REPLY, reply.ticketNo(), emails.customerReply(reply));
        }
    }

    private void add(EmailKind kind, String ticketNo, MailDraft draft) {
        outbox.save(new OutboxEmail(kind, ticketNo, draft, clock.instant()));
    }
}
