package com.compweb.support_portal.admin;

import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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

    @GetMapping("/tickets/{id}")
    public TicketDetailResponse getTicket(@PathVariable Long id) {
        return service.getTicket(id);
    }
}
