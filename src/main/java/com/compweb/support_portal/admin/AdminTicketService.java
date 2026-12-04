package com.compweb.support_portal.admin;

import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import com.compweb.support_portal.common.ApiException;
import com.compweb.support_portal.ticket.SupportTicket;
import com.compweb.support_portal.ticket.SupportTicketRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What the support team can do with tickets.
 * Read-only by default: Hibernate skips dirty checking, and writes have to opt in.
 */
@Service
@Transactional(readOnly = true)
public class AdminTicketService {

    private final SupportTicketRepository tickets;

    public AdminTicketService(SupportTicketRepository tickets) {
        this.tickets = tickets;
    }

    public TicketDetailResponse getTicket(Long id) {
        // Map inside the transaction: open-in-view is off, so lazy data can't load later
        return AdminTicketMapper.toDetail(requireTicket(id));
    }

    /** Soft-deleted tickets count as missing, so they answer 404 like any unknown id. */
    SupportTicket requireTicket(Long id) {
        return tickets.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Ticket %d not found".formatted(id)));
    }
}
