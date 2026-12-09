package com.compweb.support_portal.ticket;

import com.compweb.support_portal.attachment.TicketAttachment;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Formula;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

@Entity                              // this class maps to a database table
@Table(name = "support_ticket")      // ...this one
@Getter @Setter @NoArgsConstructor   // Lombok generates getters, setters and an empty constructor
public class SupportTicket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)  // the database generates the id
    private Long id;

    private String ticketNo;         // camelCase maps to snake_case automatically: ticket_no
    private String customerName;
    private String email;
    private String ccEmails;

    @Enumerated(EnumType.STRING)     // store "HIGH", not 2. Never use ORDINAL.
    private Priority priority;

    @Enumerated(EnumType.STRING)
    private ComplaintType complaintType;

    private String contactNo;
    private String organizationName;
    private String cloudUsername;
    private String serverNameOrIp;
    private String subject;

    @Column(columnDefinition = "TEXT")   // tells Hibernate this column is TEXT, not VARCHAR
    private String message;

    @Enumerated(EnumType.STRING)
    private TicketStatus status = TicketStatus.OPEN;   // new tickets start as OPEN

    @CreationTimestamp               // Hibernate sets this on insert
    private Instant createdAt;

    @UpdateTimestamp                 // Hibernate updates this on every save
    private Instant updatedAt;

    private Instant deletedAt;

    // Counted by the database as part of the ticket query, so a page of 20 tickets
    // doesn't need 20 extra queries to load each ticket's attachments (the "N+1" problem).
    // Read-only: no setter, and Hibernate never writes it back.
    @Formula("(SELECT COUNT(*) FROM ticket_attachment a WHERE a.ticket_id = id)")
    @Setter(AccessLevel.NONE)
    private int attachmentCount;

    @OneToMany(mappedBy = "ticket", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")                   // show files in the order the customer uploaded them
    private List<TicketAttachment> attachments = new ArrayList<>();

    public void addAttachment(TicketAttachment attachment) {
        attachments.add(attachment);
        attachment.setTicket(this);
    }

    /**
     * Copies the typed-in fields onto this ticket, cleaned the same way every time:
     * trimmed, emails in lower case, the CC list without blanks or duplicates.
     * Used when a customer creates a ticket and when an admin edits one.
     * Never touches the ticket number, status, attachments or timestamps.
     */
    public void applyDetails(TicketDetails details) {
        this.customerName = details.customerName().trim();
        this.email = details.email().trim().toLowerCase();
        this.ccEmails = normalizeEmails(details.ccEmails());
        this.priority = details.priority();
        this.complaintType = details.complaintType();
        this.contactNo = details.contactNo().trim();
        this.organizationName = details.organizationName().trim();
        this.cloudUsername = details.cloudUsername().trim();
        this.serverNameOrIp = details.serverNameOrIp().trim();
        this.subject = details.subject().trim();
        this.message = details.message();   // kept as typed: line breaks and spacing matter here
    }

    /** "A@x.com, b@y.com,,a@x.com" → "a@x.com,b@y.com"; empty → null. */
    private static String normalizeEmails(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(String::toLowerCase)
                .distinct()
                .collect(Collectors.joining(","));
    }
}
