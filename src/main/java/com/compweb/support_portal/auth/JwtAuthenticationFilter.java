package com.compweb.support_portal.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

/**
 * Reads "Authorization: Bearer <token>" and, if the token is valid and its user is still active,
 * marks the request as logged in. It never rejects a request itself: SecurityConfig decides
 * which paths need a login, and SecurityErrorHandler writes the 401.
 */
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    /** Set when a token was sent but rejected, so the 401 can say so. */
    static final String INVALID_TOKEN = JwtAuthenticationFilter.class.getName() + ".INVALID_TOKEN";

    private static final String BEARER = "Bearer ";

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    private final SecurityContextHolderStrategy contextHolder = SecurityContextHolder.getContextHolderStrategy();
    private final WebAuthenticationDetailsSource detailsSource = new WebAuthenticationDetailsSource();

    public JwtAuthenticationFilter(JwtService jwtService, UserDetailsService userDetailsService) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {

        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.regionMatches(true, 0, BEARER, 0, BEARER.length())) {
            String token = header.substring(BEARER.length()).trim();
            Optional<UserDetails> user = jwtService.read(token).flatMap(this::loadUser);

            if (user.isPresent()) {
                var authentication = UsernamePasswordAuthenticationToken.authenticated(
                        user.get(), null, user.get().getAuthorities());
                authentication.setDetails(detailsSource.buildDetails(request));

                SecurityContext context = contextHolder.createEmptyContext();
                context.setAuthentication(authentication);
                contextHolder.setContext(context);
            } else {
                request.setAttribute(INVALID_TOKEN, true);
            }
        }
        chain.doFilter(request, response);
    }

    // A valid token stops working once its user is deleted or deactivated, or their password changes
    private Optional<UserDetails> loadUser(JwtService.TokenClaims claims) {
        try {
            return Optional.of(userDetailsService.loadUserByUsername(claims.email()))
                    .filter(UserDetails::isEnabled)
                    .filter(user -> !(user instanceof AdminPrincipal admin) || samePassword(claims, admin));
        } catch (UsernameNotFoundException e) {
            return Optional.empty();
        }
    }

    private static boolean samePassword(JwtService.TokenClaims claims, AdminPrincipal admin) {
        if (claims.passwordVersion() != null) {
            return claims.passwordVersion() == admin.passwordChangedAt().toEpochMilli();
        }
        // An older token without the claim: fine if it was issued after the last change (whole seconds)
        return !claims.issuedAt().isBefore(admin.passwordChangedAt().truncatedTo(ChronoUnit.SECONDS));
    }
}
