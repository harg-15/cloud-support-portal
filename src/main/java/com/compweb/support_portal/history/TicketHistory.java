package com.compweb.support_portal.history;

import com.compweb.support_portal.auth.AdminUser;
import com.compweb.support_portal.auth.AdminUserRepository;
import com.compweb.support_portal.ticket.SupportTicket;
import java.time.Clock;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes a ticket's history. Every method joins the caller's transaction (MANDATORY), so an
 * event is saved together with the change it describes or not at all.
 */
@Service
@Transactional(propagation = Propagation.MANDATORY)
public class TicketHistory {

    private final TicketEventRepository events;
    private final AdminUserRepository users;
    private final Clock clock;

    public TicketHistory(TicketEventRepository events, AdminUserRepository users, Clock clock) {
        this.events = events;
        this.users = users;
        this.clock = clock;
    }

    public void created(SupportTicket ticket) {
        events.save(new TicketEvent(ticket, null, TicketEventType.CREATED, null, null, null,
                ticket.getCreatedAt() != null ? ticket.getCreatedAt() : clock.instant()));
    }

    public void statusChanged(SupportTicket ticket, Long actorId, Enum<?> from, Enum<?> to) {
        add(ticket, actorId, TicketEventType.STATUS_CHANGED, "status", from.name(), to.name());
    }

    /** Records the field only if the value really changed; returns whether it did. */
    public boolean edited(SupportTicket ticket, Long actorId, String field, Object from, Object to) {
        String before = text(from);
        String after = text(to);
        if (Objects.equals(before, after)) return false;
        add(ticket, actorId, TicketEventType.EDITED, field, before, after);
        return true;
    }

    public void noteAdded(SupportTicket ticket, Long actorId) {
        add(ticket, actorId, TicketEventType.NOTE_ADDED, null, null, null);
    }

    public void replySent(SupportTicket ticket, Long actorId) {
        add(ticket, actorId, TicketEventType.REPLY_SENT, null, null, null);
    }

    public void deleted(SupportTicket ticket, Long actorId) {
        add(ticket, actorId, TicketEventType.DELETED, null, null, null);
    }

    private void add(SupportTicket ticket, Long actorId, TicketEventType type,
                     String field, String oldValue, String newValue) {
        // A reference is enough: the person is known to exist, the token filter just loaded them
        AdminUser actor = actorId == null ? null : users.getReferenceById(actorId);
        events.save(new TicketEvent(ticket, actor, type, field, oldValue, newValue, clock.instant()));
    }

    private static String text(Object value) {
        if (value == null) return null;
        return value instanceof Enum<?> e ? e.name() : value.toString();
    }
}
