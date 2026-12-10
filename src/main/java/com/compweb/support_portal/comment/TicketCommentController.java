package com.compweb.support_portal.comment;

import com.compweb.support_portal.comment.dto.AddCommentRequest;
import com.compweb.support_portal.comment.dto.CommentResponse;
import com.compweb.support_portal.common.OpenApiConfig;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/tickets/{id}/comments")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
public class TicketCommentController {

    private final TicketCommentService service;

    public TicketCommentController(TicketCommentService service) {
        this.service = service;
    }

    @GetMapping
    public List<CommentResponse> list(@PathVariable Long id) {
        return service.list(id);
    }

    /** The author is the logged-in admin. Spring Security filled in the principal from the token. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CommentResponse add(@PathVariable Long id, @Valid @RequestBody AddCommentRequest request,
                               @Parameter(hidden = true) @AuthenticationPrincipal UserDetails admin) {
        return service.add(id, request, admin.getUsername());
    }
}
