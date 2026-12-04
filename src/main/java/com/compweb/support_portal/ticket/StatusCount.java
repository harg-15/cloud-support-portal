package com.compweb.support_portal.ticket;

/**
 * One row of "how many tickets have each status".
 * Spring Data fills this interface straight from the query's "status" and "count" aliases.
 */
public interface StatusCount {

    TicketStatus getStatus();

    long getCount();
}
