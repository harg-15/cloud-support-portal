package com.compweb.support_portal.admin;

import com.compweb.support_portal.common.ApiException;
import org.springframework.data.domain.Sort;

import java.util.Set;

/**
 * Checks the "sort" parameter of the ticket list against the fields that may be sorted on.
 * Without this, a client could sort on any entity property, including internal ones,
 * and a typo would end up as a 500 from deep inside JPA instead of a clear 400.
 */
final class TicketListSort {

    // The admin app sorts on ticketNo, customerName, email, subject and createdAt.
    // priority and status sort by their names (HIGH, LOW, MEDIUM), not by importance.
    static final Set<String> ALLOWED = Set.of(
            "createdAt", "updatedAt", "ticketNo", "customerName", "email", "subject", "priority", "status");

    private TicketListSort() {
        // only static methods, never instantiated
    }

    /**
     * Returns the sort to use, or throws a 400 for a field that isn't allowed.
     * id is added last so rows with the same value (e.g. same createdAt) keep a fixed order across pages.
     */
    static Sort validate(Sort requested) {
        for (Sort.Order order : requested) {
            if (!ALLOWED.contains(order.getProperty())) {
                throw ApiException.badRequest("Cannot sort by '%s'. Allowed fields: %s"
                        .formatted(order.getProperty(), String.join(", ", ALLOWED.stream().sorted().toList())));
            }
        }
        return requested.and(Sort.by(Sort.Direction.DESC, "id"));
    }
}
