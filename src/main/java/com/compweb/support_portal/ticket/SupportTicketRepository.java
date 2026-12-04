package com.compweb.support_portal.ticket;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {

    /**
     * Finds a ticket that hasn't been soft-deleted.
     * The entity graph loads the attachments in the same query, because the detail page always shows them.
     */
    @EntityGraph(attributePaths = "attachments")
    Optional<SupportTicket> findByIdAndDeletedAtIsNull(Long id);

    /**
     * Counts tickets per status in one query, instead of one count query per status.
     * A status with no tickets is simply missing from the result.
     */
    @Query("""
            SELECT t.status AS status, COUNT(t) AS count
            FROM SupportTicket t
            WHERE t.deletedAt IS NULL
            GROUP BY t.status
            """)
    List<StatusCount> countByStatus();
}
