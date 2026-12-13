package com.compweb.support_portal.history;

import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketEventRepository extends JpaRepository<TicketEvent, Long> {

    /** Oldest first; ties (one edit, several fields) keep the order they were written in. */
    @EntityGraph(attributePaths = "actor")
    List<TicketEvent> findByTicketIdOrderByCreatedAtAscIdAsc(Long ticketId);
}
