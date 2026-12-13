package com.compweb.support_portal.status;

import com.compweb.support_portal.comment.CommentType;
import com.compweb.support_portal.comment.TicketComment;
import com.compweb.support_portal.comment.TicketCommentRepository;
import com.compweb.support_portal.common.ApiException;
import com.compweb.support_portal.ratelimit.RateLimitProperties;
import com.compweb.support_portal.ratelimit.RateLimiter;
import com.compweb.support_portal.ratelimit.TooManyRequestsException;
import com.compweb.support_portal.status.dto.StatusLookupRequest;
import com.compweb.support_portal.status.dto.TicketStatusResponse;
import com.compweb.support_portal.ticket.SupportTicket;
import com.compweb.support_portal.ticket.SupportTicketRepository;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The customer's view of their own request, found by ticket number and email together. */
@Service
public class StatusService {

    // The same answer for a wrong number and a wrong email, so neither can be confirmed on its own
    static final String NOT_FOUND = "We couldn't find a request with that ticket number and email address. "
            + "Check both against your confirmation email.";

    private final SupportTicketRepository tickets;
    private final TicketCommentRepository comments;
    private final RateLimiter limiter;
    private final RateLimitProperties limits;

    public StatusService(SupportTicketRepository tickets, TicketCommentRepository comments,
                         RateLimiter limiter, RateLimitProperties limits) {
        this.tickets = tickets;
        this.comments = comments;
        this.limiter = limiter;
        this.limits = limits;
    }

    @Transactional(readOnly = true)
    public TicketStatusResponse lookUp(StatusLookupRequest request, String client) {
        limiter.tryConsume("status:client:" + client, limits.statusLookupsPerClient()).ifPresent(wait -> {
            throw new TooManyRequestsException("You've checked several times in a short time. Please wait "
                    + TooManyRequestsException.roughly(wait) + " and try again.", wait);
        });

        SupportTicket ticket = tickets.findByTicketNoAndDeletedAtIsNull(request.ticketNo())
                .filter(found -> found.getEmail().equalsIgnoreCase(request.email()))
                .orElseThrow(() -> ApiException.notFound(NOT_FOUND));

        List<TicketComment> replies = comments.findByTicketIdAndTypeOrderByCreatedAtAscIdAsc(
                ticket.getId(), CommentType.CUSTOMER_REPLY);
        Instant lastUpdated = replies.stream()
                .map(TicketComment::getCreatedAt)
                .filter(sent -> sent.isAfter(ticket.getUpdatedAt()))
                .reduce((first, second) -> second)
                .orElse(ticket.getUpdatedAt());

        return new TicketStatusResponse(ticket.getTicketNo(), ticket.getSubject(), ticket.getStatus(),
                ticket.getCreatedAt(), lastUpdated,
                replies.stream().map(reply -> new TicketStatusResponse.Reply(reply.getBody(), reply.getCreatedAt())).toList());
    }
}
