package com.compweb.support_portal.ticket;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class TicketStatusTest {

    @Test
    void openCanMoveToInProgressOrClosed() {
        assertTrue(TicketStatus.OPEN.canMoveTo(TicketStatus.IN_PROGRESS));
        assertTrue(TicketStatus.OPEN.canMoveTo(TicketStatus.CLOSED));
        assertFalse(TicketStatus.OPEN.canMoveTo(TicketStatus.RESOLVED));
    }

    @Test
    void inProgressCanOnlyMoveToResolved() {
        assertTrue(TicketStatus.IN_PROGRESS.canMoveTo(TicketStatus.RESOLVED));
        assertFalse(TicketStatus.IN_PROGRESS.canMoveTo(TicketStatus.CLOSED));
        assertFalse(TicketStatus.IN_PROGRESS.canMoveTo(TicketStatus.OPEN));
    }

    @Test
    void resolvedCanOnlyMoveToInProgressOrClosed() {
        assertTrue(TicketStatus.RESOLVED.canMoveTo(TicketStatus.IN_PROGRESS));
        assertTrue(TicketStatus.RESOLVED.canMoveTo(TicketStatus.CLOSED));
        assertFalse(TicketStatus.RESOLVED.canMoveTo(TicketStatus.OPEN));
    }

    @Test
    void closedIsFinal() {
        assertTrue(TicketStatus.CLOSED.allowedNext().isEmpty());
    }
}