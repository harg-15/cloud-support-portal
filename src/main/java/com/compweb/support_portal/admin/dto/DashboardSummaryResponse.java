package com.compweb.support_portal.admin.dto;

import com.compweb.support_portal.ticket.StatusCount;
import com.compweb.support_portal.ticket.TicketStatus;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/** The numbers on the dashboard cards: all tickets, then one count per status. */
public record DashboardSummaryResponse(long total, long open, long inProgress, long resolved, long closed) {

    /** Builds the summary from the grouped counts. A status the query didn't return has 0 tickets. */
    public static DashboardSummaryResponse from(List<StatusCount> counts) {
        Map<TicketStatus, Long> byStatus = new EnumMap<>(TicketStatus.class);
        counts.forEach(row -> byStatus.put(row.getStatus(), row.getCount()));

        long open = byStatus.getOrDefault(TicketStatus.OPEN, 0L);
        long inProgress = byStatus.getOrDefault(TicketStatus.IN_PROGRESS, 0L);
        long resolved = byStatus.getOrDefault(TicketStatus.RESOLVED, 0L);
        long closed = byStatus.getOrDefault(TicketStatus.CLOSED, 0L);
        return new DashboardSummaryResponse(open + inProgress + resolved + closed, open, inProgress, resolved, closed);
    }
}
