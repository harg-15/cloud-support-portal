package com.compweb.support_portal.history;

import com.compweb.support_portal.common.ApiException;
import com.compweb.support_portal.common.OpenApiConfig;
import com.compweb.support_portal.history.dto.TicketEventResponse;
import com.compweb.support_portal.ticket.SupportTicketRepository;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
public class TicketHistoryController {

    private final TicketEventRepository events;
    private final SupportTicketRepository tickets;

    public TicketHistoryController(TicketEventRepository events, SupportTicketRepository tickets) {
        this.events = events;
        this.tickets = tickets;
    }

    /** Everything that happened to a ticket, oldest first. A deleted ticket answers 404 like elsewhere. */
    @GetMapping("/api/admin/tickets/{id}/history")
    @Transactional(readOnly = true)
    public List<TicketEventResponse> history(@PathVariable Long id) {
        if (tickets.findByIdAndDeletedAtIsNull(id).isEmpty()) {
            throw ApiException.notFound("Ticket %d not found".formatted(id));
        }
        return events.findByTicketIdOrderByCreatedAtAscIdAsc(id).stream().map(TicketEventResponse::of).toList();
    }
}
