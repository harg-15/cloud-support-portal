package com.compweb.support_portal.notification;

import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface OutboxEmailRepository extends JpaRepository<OutboxEmail, Long> {

    /**
     * Emails to hand to RabbitMQ: new ones, and queued ones that should have come back long ago
     * (RabbitMQ lost them). Locked, and skipped by any other API instance doing the same.
     */
    @Query(value = """
            SELECT * FROM email_outbox
            WHERE status = 'PENDING' OR (status = 'QUEUED' AND due_at < :lostBefore)
            ORDER BY id
            LIMIT :limit
            FOR UPDATE SKIP LOCKED""", nativeQuery = true)
    List<OutboxEmail> lockDue(Instant lostBefore, int limit);

    /** Sent emails hold customer details; they're kept for a while to answer "did it go out?", then removed */
    @Modifying
    @Query("DELETE FROM OutboxEmail e WHERE e.status = com.compweb.support_portal.notification.EmailStatus.SENT AND e.sentAt < :before")
    int deleteSentBefore(Instant before);

    List<OutboxEmail> findByTicketNoOrderById(String ticketNo);
}
