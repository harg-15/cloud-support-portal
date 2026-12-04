package com.compweb.support_portal.admin;

import com.compweb.support_portal.admin.dto.AttachmentFile;
import com.compweb.support_portal.admin.dto.DashboardSummaryResponse;
import com.compweb.support_portal.attachment.AttachmentStorage;
import com.compweb.support_portal.attachment.TicketAttachment;
import com.compweb.support_portal.attachment.TicketAttachmentRepository;
import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import com.compweb.support_portal.admin.dto.TicketSummaryResponse;
import com.compweb.support_portal.common.PageResponse;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.common.ApiException;
import com.compweb.support_portal.ticket.SupportTicket;
import com.compweb.support_portal.ticket.SupportTicketRepository;
import com.compweb.support_portal.ticket.TicketStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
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

    private static final Logger log = LoggerFactory.getLogger(AdminTicketService.class);

    private final SupportTicketRepository tickets;
    private final TicketAttachmentRepository attachments;
    private final AttachmentStorage storage;

    public AdminTicketService(SupportTicketRepository tickets, TicketAttachmentRepository attachments,
                              AttachmentStorage storage) {
        this.tickets = tickets;
        this.attachments = attachments;
        this.storage = storage;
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

    /** The file behind one attachment of a ticket. 404 if either doesn't exist or they don't belong together. */
    public AttachmentFile getAttachment(Long ticketId, Long attachmentId) {
        TicketAttachment attachment = attachments.findByIdAndTicketIdAndTicketDeletedAtIsNull(attachmentId, ticketId)
                .orElseThrow(() -> ApiException.notFound("Attachment %d not found".formatted(attachmentId)));
        Resource content = storage.load(attachment.getStoredFileName()).orElseThrow(() -> {
            // The database row exists but the file is gone: worth a warning, the client just sees a 404
            log.warn("Attachment {} of ticket {} is missing on disk", attachmentId, ticketId);
            return ApiException.notFound("Attachment %d not found".formatted(attachmentId));
        });
        return new AttachmentFile(content, attachment.getContentType(), attachment.getOriginalFileName());
    }

    /** Soft-deleted tickets count as missing, so they answer 404 like any unknown id. */
    SupportTicket requireTicket(Long id) {
        return tickets.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Ticket %d not found".formatted(id)));
    }
}
