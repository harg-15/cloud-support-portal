package com.compweb.support_portal.admin;

import com.compweb.support_portal.admin.dto.DashboardSummaryResponse;
import com.compweb.support_portal.ticket.StatusCount;
import com.compweb.support_portal.ticket.TicketStatus;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class DashboardSummaryResponseTest {

    private static StatusCount row(TicketStatus status, long count) {
        return new StatusCount() {
            public TicketStatus getStatus() { return status; }
            public long getCount() { return count; }
        };
    }

    @Test
    void addsUpTheTotalFromEveryStatus() {
        DashboardSummaryResponse summary = DashboardSummaryResponse.from(List.of(
                row(TicketStatus.OPEN, 38), row(TicketStatus.IN_PROGRESS, 27),
                row(TicketStatus.RESOLVED, 56), row(TicketStatus.CLOSED, 3)));

        assertEquals(new DashboardSummaryResponse(124, 38, 27, 56, 3), summary);
    }

    @Test
    void missingStatusesCountAsZero() {
        DashboardSummaryResponse summary = DashboardSummaryResponse.from(List.of(row(TicketStatus.RESOLVED, 4)));

        assertEquals(new DashboardSummaryResponse(4, 0, 0, 4, 0), summary);
    }

    @Test
    void noTicketsAtAll() {
        assertEquals(new DashboardSummaryResponse(0, 0, 0, 0, 0), DashboardSummaryResponse.from(List.of()));
    }
}
