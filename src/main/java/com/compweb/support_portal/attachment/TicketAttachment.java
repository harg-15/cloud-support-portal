package com.compweb.support_portal.attachment;

import com.compweb.support_portal.ticket.SupportTicket;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "ticket_attachment")
@Getter @Setter @NoArgsConstructor
public class TicketAttachment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id")
    private SupportTicket ticket;

    private String originalFileName;
    private String storedFileName;
    private String contentType;
    private long sizeBytes;

    @CreationTimestamp
    private Instant createdAt;
}
