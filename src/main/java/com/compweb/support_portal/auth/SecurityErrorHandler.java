package com.compweb.support_portal.auth;

import com.compweb.support_portal.common.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerExceptionResolver;

/**
 * Security errors happen in the filter chain, before any controller, so @RestControllerAdvice
 * doesn't see them. Handing them to Spring MVC's exception resolver sends them through
 * GlobalExceptionHandler anyway, and they come out in the same Problem Details format as every other error.
 */
@Component
public class SecurityErrorHandler implements AuthenticationEntryPoint, AccessDeniedHandler {

    private final HandlerExceptionResolver resolver;

    public SecurityErrorHandler(@Qualifier("handlerExceptionResolver") HandlerExceptionResolver resolver) {
        this.resolver = resolver;
    }

    // 401: no token, or a token we don't accept
    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response, AuthenticationException ex) {
        boolean tokenRejected = request.getAttribute(JwtAuthenticationFilter.INVALID_TOKEN) != null;
        String detail = tokenRejected
                ? "The token is invalid or has expired. Please log in again."
                : "Log in to use this endpoint.";

        response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
        resolver.resolveException(request, response, null, ApiException.unauthorized(detail));
    }

    // 403: logged in, but not allowed here
    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, AccessDeniedException ex) {
        resolver.resolveException(request, response, null,
                new ApiException(HttpStatus.FORBIDDEN, "Forbidden", "You don't have access to this endpoint."));
    }
}
