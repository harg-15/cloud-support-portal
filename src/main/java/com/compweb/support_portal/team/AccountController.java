package com.compweb.support_portal.team;

import com.compweb.support_portal.auth.AdminPrincipal;
import com.compweb.support_portal.auth.dto.LoginResponse;
import com.compweb.support_portal.common.OpenApiConfig;
import com.compweb.support_portal.team.dto.ChangePasswordRequest;
import com.compweb.support_portal.team.dto.TeamMemberResponse;
import com.compweb.support_portal.team.dto.UpdateProfileRequest;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in person's own account. Open to everyone signed in, even with a temporary password. */
@RestController
@RequestMapping("/api/admin/me")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
public class AccountController {

    private final TeamService service;

    public AccountController(TeamService service) {
        this.service = service;
    }

    @GetMapping
    public TeamMemberResponse me(@Parameter(hidden = true) @AuthenticationPrincipal AdminPrincipal me) {
        return service.me(me);
    }

    @PutMapping
    public TeamMemberResponse updateProfile(@Valid @RequestBody UpdateProfileRequest request,
                                            @Parameter(hidden = true) @AuthenticationPrincipal AdminPrincipal me) {
        return service.updateProfile(me, request);
    }

    /** Returns a new token for this session; every other session of this person ends. */
    @PostMapping("/password")
    public LoginResponse changePassword(@Valid @RequestBody ChangePasswordRequest request,
                                        @Parameter(hidden = true) @AuthenticationPrincipal AdminPrincipal me) {
        return service.changePassword(me, request);
    }
}
