package com.compweb.support_portal.comment;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TicketCommentRepository extends JpaRepository<TicketComment, Long> {

    /** Oldest first. The authors come in the same query, so naming them doesn't cost a query per comment. */
    @EntityGraph(attributePaths = "author")
    List<TicketComment> findByTicketIdOrderByCreatedAtAscIdAsc(Long ticketId);

    /** Only one kind, oldest first: the status page shows replies and never internal notes. */
    List<TicketComment> findByTicketIdAndTypeOrderByCreatedAtAscIdAsc(Long ticketId, CommentType type);
}
