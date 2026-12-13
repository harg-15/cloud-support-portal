package com.compweb.support_portal.comment;

import com.compweb.support_portal.auth.AdminUser;
import com.compweb.support_portal.auth.AdminUserRepository;
import com.compweb.support_portal.comment.dto.AddCommentRequest;
import com.compweb.support_portal.comment.dto.CommentResponse;
import com.compweb.support_portal.common.ApiException;
import com.compweb.support_portal.history.TicketHistory;
import com.compweb.support_portal.ticket.SupportTicket;
import com.compweb.support_portal.ticket.SupportTicketRepository;
import com.compweb.support_portal.ticket.TicketStatus;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Internal notes and customer replies on a ticket (design doc, sections 4.3 and 6.2). */
@Service
@Transactional(readOnly = true)
public class TicketCommentService {

    private final TicketCommentRepository comments;
    private final SupportTicketRepository tickets;
    private final AdminUserRepository admins;
    private final ApplicationEventPublisher events;
    private final TicketHistory history;

    public TicketCommentService(TicketCommentRepository comments, SupportTicketRepository tickets,
                                AdminUserRepository admins, ApplicationEventPublisher events,
                                TicketHistory history) {
        this.comments = comments;
        this.tickets = tickets;
        this.admins = admins;
        this.events = events;
        this.history = history;
    }

    /** All notes and replies of a ticket, oldest first. */
    public List<CommentResponse> list(Long ticketId) {
        requireTicket(ticketId);
        return comments.findByTicketIdOrderByCreatedAtAscIdAsc(ticketId).stream()
                .map(CommentResponse::from)
                .toList();
    }

    /**
     * Adds a note or a reply written by the admin with this email (taken from the token).
     * A closed ticket is final, so nothing can be added to it: 409, like editing it.
     * A reply is emailed to the customer once this transaction commits; a note never leaves the app.
     */
    @Transactional
    public CommentResponse add(Long ticketId, AddCommentRequest request, String authorEmail) {
        SupportTicket ticket = requireTicket(ticketId);
        if (ticket.getStatus() == TicketStatus.CLOSED) {
            throw ApiException.conflict("Ticket is closed",
                    "Ticket %s is closed; notes and replies can't be added".formatted(ticket.getTicketNo()));
        }
        // The token was checked a moment ago, so this only fails if the admin was removed in between
        AdminUser author = admins.findByEmailIgnoreCase(authorEmail)
                .orElseThrow(() -> ApiException.unauthorized("Your account no longer exists"));

        TicketComment comment = new TicketComment();
        comment.setTicket(ticket);
        comment.setAuthor(author);
        comment.setType(request.type());
        comment.setBody(request.body().strip());
        TicketComment saved = comments.save(comment);

        if (saved.getType() == CommentType.CUSTOMER_REPLY) {
            history.replySent(ticket, author.getId());
            events.publishEvent(CustomerReplyEvent.from(saved));
        } else {
            history.noteAdded(ticket, author.getId());
        }
        return CommentResponse.from(saved);
    }

    // Soft-deleted tickets count as missing, as everywhere else in the admin API
    private SupportTicket requireTicket(Long id) {
        return tickets.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Ticket %d not found".formatted(id)));
    }
}
