package com.compweb.support_portal.admin;

import com.compweb.support_portal.auth.AdminPrincipal;
import com.compweb.support_portal.history.TicketHistory;
import com.compweb.support_portal.admin.dto.AttachmentFile;
import com.compweb.support_portal.admin.dto.DashboardSummaryResponse;
import com.compweb.support_portal.attachment.AttachmentStorage;
import com.compweb.support_portal.attachment.TicketAttachment;
import com.compweb.support_portal.attachment.TicketAttachmentRepository;
import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import com.compweb.support_portal.admin.dto.TicketSummaryResponse;
import com.compweb.support_portal.admin.dto.UpdateTicketRequest;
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

import java.time.Clock;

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
    private final TicketHistory history;
    private final Clock clock;

    public AdminTicketService(SupportTicketRepository tickets, TicketAttachmentRepository attachments,
                              AttachmentStorage storage, TicketHistory history, Clock clock) {
        this.tickets = tickets;
        this.attachments = attachments;
        this.storage = storage;
        this.history = history;
        this.clock = clock;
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
    public TicketDetailResponse changeStatus(Long id, TicketStatus next, AdminPrincipal by) {
        SupportTicket ticket = requireTicket(id);
        TicketStatus current = ticket.getStatus();
        if (!current.canMoveTo(next)) {
            throw ApiException.conflict("Invalid status change",
                    "Cannot change status from %s to %s".formatted(current, next));
        }
        ticket.setStatus(next);
        history.statusChanged(ticket, by.id(), current, next);
        // No save() needed: the ticket is managed, so Hibernate writes the change at commit.
        // Flushing now runs the UPDATE early, which also fills in the new updatedAt for the response.
        tickets.flush();
        return AdminTicketMapper.toDetail(ticket);
    }

    /**
     * Replaces the editable fields of a ticket (design doc, section 5.2): priority, complaint type,
     * subject, contact number and server name/IP. Everything else is the customer's original request.
     * A closed ticket is final, so editing it is a 409 like any other change to it.
     */
    @Transactional
    public TicketDetailResponse updateTicket(Long id, UpdateTicketRequest request, AdminPrincipal by) {
        SupportTicket ticket = requireTicket(id);
        if (ticket.getStatus() == TicketStatus.CLOSED) {
            throw ApiException.conflict("Ticket is closed",
                    "Ticket %s is closed and can't be edited".formatted(ticket.getTicketNo()));
        }
        // Trimmed the same way as when the customer created the ticket (TicketService.create).
        // Only fields whose value really changes go into the history.
        Long actor = by.id();
        history.edited(ticket, actor, "priority", ticket.getPriority(), request.priority());
        history.edited(ticket, actor, "complaintType", ticket.getComplaintType(), request.complaintType());
        history.edited(ticket, actor, "subject", ticket.getSubject(), request.subject().trim());
        history.edited(ticket, actor, "contactNo", ticket.getContactNo(), request.contactNo().trim());
        history.edited(ticket, actor, "serverNameOrIp", ticket.getServerNameOrIp(), request.serverNameOrIp().trim());
        ticket.setPriority(request.priority());
        ticket.setComplaintType(request.complaintType());
        ticket.setSubject(request.subject().trim());
        ticket.setContactNo(request.contactNo().trim());
        ticket.setServerNameOrIp(request.serverNameOrIp().trim());
        // No save(): the ticket is managed, so dirty checking writes the changes.
        // Flushing now also gives the response the new updatedAt.
        tickets.flush();
        return AdminTicketMapper.toDetail(ticket);
    }

    /**
     * Soft delete: the row and its files stay (for audits, and so it can be restored), but
     * deletedAt hides the ticket everywhere: the list, the dashboard counts, the detail page
     * and attachment downloads all answer as if it doesn't exist. Deleting it again is a 404.
     */
    @Transactional
    public void deleteTicket(Long id, AdminPrincipal by) {
        SupportTicket ticket = requireTicket(id);
        ticket.setDeletedAt(clock.instant());
        history.deleted(ticket, by.id());
        log.info("Ticket {} soft-deleted by {}", ticket.getTicketNo(), by.email());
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
