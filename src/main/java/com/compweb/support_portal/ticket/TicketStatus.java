package com.compweb.support_portal.ticket;

import java.util.EnumSet;
import java.util.Set;

/**
 * The lifecycle states of a support ticket.
 *
 * <p>The allowed moves between states are defined here, in one place,
 * so every part of the app follows the same rules (design doc, section 5.1).
 */
public enum TicketStatus {
    OPEN,
    IN_PROGRESS,
    RESOLVED,
    CLOSED;

    /**
     * Returns the statuses a ticket in this status may move to next.
     *
     * <p>The switch must cover every status, so adding a new status without
     * deciding its moves is a compile error, not a hidden bug.
     */
    public Set<TicketStatus> allowedNext() {
        return switch (this) {
            case OPEN -> EnumSet.of(IN_PROGRESS, CLOSED);       // closed directly = spam or duplicate
            case IN_PROGRESS -> EnumSet.of(RESOLVED);
            case RESOLVED -> EnumSet.of(IN_PROGRESS, CLOSED);   // back to in progress = the fix didn't work
            case CLOSED -> EnumSet.noneOf(TicketStatus.class);  // final: a closed ticket never changes
        };
    }

    /** Returns true if a ticket in this status may move to {@code next}. */
    public boolean canMoveTo(TicketStatus next) {
        return allowedNext().contains(next);
    }
}