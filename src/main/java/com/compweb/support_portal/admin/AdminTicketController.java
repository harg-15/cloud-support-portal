package com.compweb.support_portal.admin;

import com.compweb.support_portal.admin.dto.ChangeStatusRequest;
import com.compweb.support_portal.admin.dto.DashboardSummaryResponse;
import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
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
