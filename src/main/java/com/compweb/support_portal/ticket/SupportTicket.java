package com.compweb.support_portal.ticket;

import com.compweb.support_portal.attachment.TicketAttachment;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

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

    @OneToMany(mappedBy = "ticket", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")                   // show files in the order the customer uploaded them
    private List<TicketAttachment> attachments = new ArrayList<>();

    public void addAttachment(TicketAttachment attachment) {
        attachments.add(attachment);
        attachment.setTicket(this);
    }
}
