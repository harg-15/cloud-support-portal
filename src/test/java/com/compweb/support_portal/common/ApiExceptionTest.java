package com.compweb.support_portal.common;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ApiExceptionTest {

    @Test
    void notFoundHas404AndTitle() {
        ApiException ex = ApiException.notFound("Ticket 42 not found");

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
        assertEquals("Not found", ex.getTitle());
        assertEquals("Ticket 42 not found", ex.getMessage());
    }

    @Test
    void conflictHas409AndGivenTitle() {
        ApiException ex = ApiException.conflict("Invalid status change",
                "Cannot change status from OPEN to RESOLVED");

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertEquals("Invalid status change", ex.getTitle());
        assertEquals("Cannot change status from OPEN to RESOLVED", ex.getMessage());
    }

    @Test
    void badRequestHas400AndTitle() {
        ApiException ex = ApiException.badRequest("Cannot sort by 'password'");

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertEquals("Bad request", ex.getTitle());
        assertEquals("Cannot sort by 'password'", ex.getMessage());
    }
}
