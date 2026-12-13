package com.compweb.support_portal.history;

import com.compweb.support_portal.auth.AdminUser;
import com.compweb.support_portal.ticket.SupportTicket;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** One line of a ticket's history. Never changed once written. */
@Entity
@Table(name = "ticket_event")
@Getter
@NoArgsConstructor
public class TicketEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id")
    private SupportTicket ticket;

    // Null when the customer did it
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "admin_user_id")
    private AdminUser actor;

    @Enumerated(EnumType.STRING)
    private TicketEventType type;

    private String field;

    @Column(columnDefinition = "TEXT")
    private String oldValue;

    @Column(columnDefinition = "TEXT")
    private String newValue;

    private Instant createdAt;

    TicketEvent(SupportTicket ticket, AdminUser actor, TicketEventType type,
                String field, String oldValue, String newValue, Instant createdAt) {
        this.ticket = ticket;
        this.actor = actor;
        this.type = type;
        this.field = field;
        this.oldValue = oldValue;
        this.newValue = newValue;
        this.createdAt = createdAt;
    }
}
