package com.compweb.support_portal.admin;

import com.compweb.support_portal.common.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TicketListSortTest {

    @Test
    void allowedFieldKeepsItsDirectionAndGetsIdAsTieBreaker() {
        Sort sort = TicketListSort.validate(Sort.by(Sort.Direction.ASC, "customerName"));

        assertEquals(Sort.by(Sort.Order.asc("customerName"), Sort.Order.desc("id")), sort);
    }

    @Test
    void unknownFieldIs400() {
        ApiException ex = assertThrows(ApiException.class,
                () -> TicketListSort.validate(Sort.by("password")));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertTrue(ex.getMessage().startsWith("Cannot sort by 'password'"));
    }

    @Test
    void everyFieldOfAMultiFieldSortIsChecked() {
        assertThrows(ApiException.class,
                () -> TicketListSort.validate(Sort.by("createdAt").and(Sort.by("deletedAt"))));
    }

    @Test
    void unsortedRequestStillGetsTheTieBreaker() {
        assertEquals(Sort.by(Sort.Order.desc("id")), TicketListSort.validate(Sort.unsorted()));
    }
}
