package com.compweb.support_portal.comment;

import com.compweb.support_portal.auth.AdminUser;
import com.compweb.support_portal.ticket.SupportTicket;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/** An internal note or a reply to the customer, written by an admin on a ticket. */
@Entity
@Table(name = "ticket_comment")
@Getter @Setter @NoArgsConstructor
public class TicketComment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id")
    private SupportTicket ticket;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "admin_user_id")
    private AdminUser author;

    @Enumerated(EnumType.STRING)
    private CommentType type;

    @Column(columnDefinition = "TEXT")
    private String body;

    @CreationTimestamp
    private Instant createdAt;
}
