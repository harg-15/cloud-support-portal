package com.compweb.support_portal.ticket;

import com.compweb.support_portal.ticket.dto.CreateTicketRequest;
import com.compweb.support_portal.ticket.dto.TicketCreatedResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {

    private final TicketService ticketService;

    public TicketController(TicketService ticketService) {
        this.ticketService = ticketService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)   // 201 Created, not 200
    public TicketCreatedResponse create(
            @Valid @RequestPart("ticket") CreateTicketRequest request,
            @RequestPart(value = "files", required = false) List<MultipartFile> files) {
        return ticketService.create(request, files);
    }
}
