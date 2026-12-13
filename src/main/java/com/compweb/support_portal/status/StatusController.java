package com.compweb.support_portal.status;

import com.compweb.support_portal.status.dto.StatusLookupRequest;
import com.compweb.support_portal.status.dto.TicketStatusResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public: a customer checks their request. It's a POST although it only reads, so the email
 * address travels in the body and never ends up in access logs, browser history or a Referer.
 */
@RestController
public class StatusController {

    private final StatusService service;

    public StatusController(StatusService service) {
        this.service = service;
    }

    @PostMapping("/api/tickets/status")
    public ResponseEntity<TicketStatusResponse> lookUp(@Valid @RequestBody StatusLookupRequest request,
                                                       HttpServletRequest http) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(service.lookUp(request, http.getRemoteAddr()));
    }
}
