package com.compweb.support_portal.admin;

import com.compweb.support_portal.admin.dto.ChangeStatusRequest;
import com.compweb.support_portal.admin.dto.DashboardSummaryResponse;
import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import com.compweb.support_portal.admin.dto.TicketSummaryResponse;
import com.compweb.support_portal.common.PageResponse;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.ticket.TicketStatus;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The support team's API. Only translates HTTP to service calls; the rules live in AdminTicketService.
 */
@RestController
@RequestMapping("/api/admin")
public class AdminTicketController {

    private final AdminTicketService service;

    public AdminTicketController(AdminTicketService service) {
        this.service = service;
    }

    @GetMapping("/dashboard/summary")
    public DashboardSummaryResponse getDashboardSummary() {
        return service.getDashboardSummary();
    }

    /**
     * GET /api/admin/tickets?search=&status=&priority=&page=0&size=20&sort=createdAt,desc
     * Spring builds the Pageable from page, size and sort; size is capped at 100 in application.properties.
     */
    @GetMapping("/tickets")
    public PageResponse<TicketSummaryResponse> listTickets(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) TicketStatus status,
            @RequestParam(required = false) Priority priority,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return service.listTickets(search, status, priority, pageable);
    }

    @GetMapping("/tickets/{id}")
    public TicketDetailResponse getTicket(@PathVariable Long id) {
        return service.getTicket(id);
    }

    // PATCH, not PUT: only the status changes, not the whole ticket
    @PatchMapping("/tickets/{id}/status")
    public TicketDetailResponse changeStatus(@PathVariable Long id, @Valid @RequestBody ChangeStatusRequest request) {
        return service.changeStatus(id, request.status());
    }
}
