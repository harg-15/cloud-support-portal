package com.compweb.support_portal.admin;

import com.compweb.support_portal.admin.dto.DashboardSummaryResponse;
import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import com.compweb.support_portal.admin.dto.TicketSummaryResponse;
import com.compweb.support_portal.common.PageResponse;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.common.ApiException;
import com.compweb.support_portal.ticket.SupportTicket;
import com.compweb.support_portal.ticket.SupportTicketRepository;
import com.compweb.support_portal.ticket.TicketStatus;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import static com.compweb.support_portal.ticket.TicketSpecifications.hasPriority;
import static com.compweb.support_portal.ticket.TicketSpecifications.hasStatus;
import static com.compweb.support_portal.ticket.TicketSpecifications.matchesSearch;
import static com.compweb.support_portal.ticket.TicketSpecifications.notDeleted;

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

    public DashboardSummaryResponse getDashboardSummary() {
        return DashboardSummaryResponse.from(tickets.countByStatus());
    }

    /** One page of tickets. Every filter is optional; blank ones are ignored. */
    public PageResponse<TicketSummaryResponse> listTickets(
            String search, TicketStatus status, Priority priority, Pageable pageable) {
        Specification<SupportTicket> filter = notDeleted();
        if (StringUtils.hasText(search)) {
            filter = filter.and(matchesSearch(search));
        }
        if (status != null) {
            filter = filter.and(hasStatus(status));
        }
        if (priority != null) {
            filter = filter.and(hasPriority(priority));
        }
        Pageable checked = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(),
                TicketListSort.validate(pageable.getSort()));
        return PageResponse.from(tickets.findAll(filter, checked).map(AdminTicketMapper::toSummary));
    }

    public TicketDetailResponse getTicket(Long id) {
        // Map inside the transaction: open-in-view is off, so lazy data can't load later
        return AdminTicketMapper.toDetail(requireTicket(id));
    }

    /**
     * Moves a ticket to a new status, if the lifecycle allows it (design doc, section 5.1).
     * A move that isn't allowed is a 409: the request is valid, the ticket's current state forbids it.
     */
    @Transactional   // this one writes, so it overrides the class-level readOnly
    public TicketDetailResponse changeStatus(Long id, TicketStatus next) {
        SupportTicket ticket = requireTicket(id);
        TicketStatus current = ticket.getStatus();
        if (!current.canMoveTo(next)) {
            throw ApiException.conflict("Invalid status change",
                    "Cannot change status from %s to %s".formatted(current, next));
        }
        ticket.setStatus(next);
        // No save() needed: the ticket is managed, so Hibernate writes the change at commit.
        // Flushing now runs the UPDATE early, which also fills in the new updatedAt for the response.
        tickets.flush();
        return AdminTicketMapper.toDetail(ticket);
    }

    /** Soft-deleted tickets count as missing, so they answer 404 like any unknown id. */
    SupportTicket requireTicket(Long id) {
        return tickets.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Ticket %d not found".formatted(id)));
    }
}
