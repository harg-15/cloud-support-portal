package com.compweb.support_portal.ticket;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {

    /**
     * Finds a ticket that hasn't been soft-deleted.
     * The entity graph loads the attachments in the same query, because the detail page always shows them.
     */
    @EntityGraph(attributePaths = "attachments")
    Optional<SupportTicket> findByIdAndDeletedAtIsNull(Long id);
}
