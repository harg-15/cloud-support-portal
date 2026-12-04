package com.compweb.support_portal.ticket;

import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.stream.Stream;

/**
 * Reusable WHERE conditions for the admin ticket list.
 * Each filter is its own Specification, so the service only adds the ones the request asked for.
 */
public final class TicketSpecifications {

    private static final char ESCAPE = '\\';

    private TicketSpecifications() {
        // only static methods, never instantiated
    }

    /** Soft-deleted tickets never show up in the admin list. */
    public static Specification<SupportTicket> notDeleted() {
        return (root, query, cb) -> cb.isNull(root.get("deletedAt"));
    }

    public static Specification<SupportTicket> hasStatus(TicketStatus status) {
        return (root, query, cb) -> cb.equal(root.get("status"), status);
    }

    public static Specification<SupportTicket> hasPriority(Priority priority) {
        return (root, query, cb) -> cb.equal(root.get("priority"), priority);
    }

    /** Case-insensitive "contains" match on ticket number, customer name, email or subject. */
    public static Specification<SupportTicket> matchesSearch(String search) {
        String pattern = containsPattern(search);
        return (root, query, cb) -> cb.or(
                Stream.of("ticketNo", "customerName", "email", "subject")
                        .map(field -> cb.like(cb.lower(root.get(field)), pattern, ESCAPE))
                        .toArray(Predicate[]::new));
    }

    /**
     * Turns what the admin typed into a LIKE pattern: lower case, wrapped in %.
     * % and _ are wildcards in LIKE, so they are escaped: searching "100%" finds "100%", not everything.
     */
    static String containsPattern(String search) {
        String escaped = search.trim().toLowerCase()
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }
}
