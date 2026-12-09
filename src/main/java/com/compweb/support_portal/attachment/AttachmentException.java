package com.compweb.support_portal.attachment;

import org.springframework.http.HttpStatus;

public class AttachmentException extends RuntimeException {

    private final HttpStatus status;

    public AttachmentException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
