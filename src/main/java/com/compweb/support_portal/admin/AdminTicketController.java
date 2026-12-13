package com.compweb.support_portal.admin;

import com.compweb.support_portal.auth.AdminPrincipal;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import com.compweb.support_portal.admin.dto.AttachmentFile;
import com.compweb.support_portal.admin.dto.ChangeStatusRequest;
import com.compweb.support_portal.admin.dto.DashboardSummaryResponse;
import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import com.compweb.support_portal.admin.dto.TicketSummaryResponse;
import com.compweb.support_portal.admin.dto.UpdateTicketRequest;
import com.compweb.support_portal.common.OpenApiConfig;
import com.compweb.support_portal.common.PageResponse;
import com.compweb.support_portal.ticket.Priority;
import com.compweb.support_portal.ticket.TicketStatus;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;

/**
 * The support team's API. Only translates HTTP to service calls; the rules live in AdminTicketService.
 */
@RestController
@RequestMapping("/api/admin")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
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
    public TicketDetailResponse changeStatus(@PathVariable Long id, @Valid @RequestBody ChangeStatusRequest request,
                                             @Parameter(hidden = true) @AuthenticationPrincipal AdminPrincipal by) {
        return service.changeStatus(id, request.status(), by);
    }

    /**
     * PUT, not PATCH: the admin app always sends all five editable fields, and the ticket takes
     * exactly those values. Status has its own endpoint because it has lifecycle rules.
     */
    @PutMapping("/tickets/{id}")
    public TicketDetailResponse updateTicket(@PathVariable Long id, @Valid @RequestBody UpdateTicketRequest request,
                                             @Parameter(hidden = true) @AuthenticationPrincipal AdminPrincipal by) {
        return service.updateTicket(id, request, by);
    }

    /** Soft delete. 204 No Content: it worked, and there's nothing to send back. */
    @DeleteMapping("/tickets/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTicket(@PathVariable Long id,
                             @Parameter(hidden = true) @AuthenticationPrincipal AdminPrincipal by) {
        service.deleteTicket(id, by);
    }

    /**
     * The image bytes of one attachment. The admin app fetches it with the Bearer token and shows it
     * from a blob URL, because a plain <img src> can't send the token.
     */
    @GetMapping("/tickets/{id}/attachments/{attachmentId}")
    public ResponseEntity<Resource> getAttachment(@PathVariable Long id, @PathVariable Long attachmentId) {
        AttachmentFile file = service.getAttachment(id, attachmentId);
        return ResponseEntity.ok()
                // The type was checked from the file's first bytes at upload, so it's safe to send as is
                .contentType(MediaType.parseMediaType(file.contentType()))
                // inline: show in the browser; the customer's file name (UTF-8 safe) is used for downloads
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline()
                        .filename(file.originalFileName(), StandardCharsets.UTF_8).build().toString())
                // Customer screenshots are private: don't keep them in shared or browser caches
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(file.content());
    }
}
