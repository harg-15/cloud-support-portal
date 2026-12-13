package com.compweb.support_portal.notification;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** One email, ready to send exactly as written, and how far it has got. */
@Entity
@Table(name = "email_outbox")
@Getter
@NoArgsConstructor
public class OutboxEmail {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    private EmailKind kind;

    private String ticketNo;

    private String toAddress;

    @Column(columnDefinition = "TEXT")
    private String ccAddresses;

    @Column(columnDefinition = "TEXT")
    private String subject;

    @Column(columnDefinition = "TEXT")
    private String body;

    @Enumerated(EnumType.STRING)
    private EmailStatus status;

    private int attempts;

    @Column(columnDefinition = "TEXT")
    private String lastError;

    private Instant createdAt;

    private Instant dueAt;

    private Instant sentAt;

    OutboxEmail(EmailKind kind, String ticketNo, MailDraft draft, Instant now) {
        this.kind = kind;
        this.ticketNo = ticketNo;
        this.toAddress = draft.to();
        this.ccAddresses = String.join(",", draft.cc());
        this.subject = draft.subject();
        this.body = draft.html();
        this.status = EmailStatus.PENDING;
        this.createdAt = now;
        this.dueAt = now;
    }

    List<String> cc() {
        return ccAddresses.isEmpty() ? List.of() : Arrays.asList(ccAddresses.split(","));
    }

    boolean finished() {
        return status == EmailStatus.SENT || status == EmailStatus.FAILED;
    }

    void queued(Instant dueAt) {
        this.status = EmailStatus.QUEUED;
        this.dueAt = dueAt;
    }

    void sent(Instant now) {
        this.status = EmailStatus.SENT;
        this.attempts++;
        this.lastError = null;
        this.sentAt = now;
    }

    /** A failed attempt; another one comes at {@code retryAt}, or never if that is null. */
    void failed(String reason, Instant retryAt) {
        this.attempts++;
        this.lastError = reason;
        if (retryAt == null) {
            this.status = EmailStatus.FAILED;
        } else {
            queued(retryAt);
        }
    }
}
