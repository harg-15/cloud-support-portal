package com.compweb.support_portal.Ticket;

import com.compweb.support_portal.Ticket.dto.CreateTicketRequest;
import com.compweb.support_portal.Ticket.dto.TicketCreatedResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {

    private final TicketService ticketService;

    public TicketController(TicketService ticketService) {
        this.ticketService = ticketService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)   // 201 Created, not 200
    public TicketCreatedResponse create(@Valid @RequestBody CreateTicketRequest request) {
        return ticketService.create(request);
    }
}