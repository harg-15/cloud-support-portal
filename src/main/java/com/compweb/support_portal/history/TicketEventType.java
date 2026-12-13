package com.compweb.support_portal.history;

public enum TicketEventType {
    /** The customer submitted the ticket */
    CREATED,
    STATUS_CHANGED,
    /** One of the editable fields (design doc, section 5.2) changed */
    EDITED,
    NOTE_ADDED,
    REPLY_SENT,
    DELETED
}
