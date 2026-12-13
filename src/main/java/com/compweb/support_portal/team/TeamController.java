package com.compweb.support_portal.team;

import com.compweb.support_portal.auth.AdminPrincipal;
import com.compweb.support_portal.common.OpenApiConfig;
import com.compweb.support_portal.team.dto.CreateMemberRequest;
import com.compweb.support_portal.team.dto.TeamMemberResponse;
import com.compweb.support_portal.team.dto.TemporaryPasswordResponse;
import com.compweb.support_portal.team.dto.UpdateMemberRequest;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Managing the support team. Admins only (SecurityConfig). */
@RestController
@RequestMapping("/api/admin/users")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
public class TeamController {

    private final TeamService service;

    public TeamController(TeamService service) {
        this.service = service;
    }

    @GetMapping
    public List<TeamMemberResponse> list() {
        return service.list();
    }

    /** The response holds the temporary password. It's shown this once and never again. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TemporaryPasswordResponse add(@Valid @RequestBody CreateMemberRequest request,
                                         @Parameter(hidden = true) @AuthenticationPrincipal AdminPrincipal by) {
        return service.add(request, by);
    }

    @PutMapping("/{id}")
    public TeamMemberResponse update(@PathVariable Long id, @Valid @RequestBody UpdateMemberRequest request,
                                     @Parameter(hidden = true) @AuthenticationPrincipal AdminPrincipal by) {
        return service.update(id, request, by);
    }

    @PostMapping("/{id}/password-reset")
    public TemporaryPasswordResponse resetPassword(@PathVariable Long id,
                                                   @Parameter(hidden = true) @AuthenticationPrincipal AdminPrincipal by) {
        return service.resetPassword(id, by);
    }
}
