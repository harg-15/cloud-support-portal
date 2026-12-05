package com.compweb.support_portal.common;

import org.springframework.http.HttpStatus;

/**
 * An error with its own HTTP status and title.
 * GlobalExceptionHandler turns it into a Problem Details response.
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String title;

    public ApiException(HttpStatus status, String title, String detail) {
        super(detail);              // the parent (RuntimeException) stores the message
        this.status = status;
        this.title = title;
    }

    /** 404: the thing the client asked for doesn't exist. */
    public static ApiException notFound(String detail) {
        return new ApiException(HttpStatus.NOT_FOUND, "Not found", detail);
    }

    /** 409: the request is valid, but not possible in the current state (e.g. CLOSED → OPEN). */
    public static ApiException conflict(String title, String detail) {
        return new ApiException(HttpStatus.CONFLICT, title, detail);
    }

    /** 400: the client sent something invalid. */
    public static ApiException badRequest(String detail) {
        return new ApiException(HttpStatus.BAD_REQUEST, "Bad request", detail);
    }

    /** 401: who the client is couldn't be confirmed (wrong login, missing or bad token). */
    public static ApiException unauthorized(String detail) {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Unauthorized", detail);
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getTitle() {
        return title;
    }
}
