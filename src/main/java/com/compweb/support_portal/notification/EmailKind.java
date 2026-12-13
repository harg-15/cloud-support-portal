package com.compweb.support_portal.notification;

/** The three emails the system sends. */
public enum EmailKind {
    /** "We received your request", to the customer and their CC addresses */
    CUSTOMER_CONFIRMATION("customer confirmation"),
    /** "New ticket", to the support team */
    BACKOFFICE_NOTIFICATION("back-office notification"),
    /** A support team reply, to the customer and their CC addresses */
    CUSTOMER_REPLY("customer reply");

    private final String label;

    EmailKind(String label) {
        this.label = label;
    }

    /** For log lines: "Could not send customer reply email for ticket ..." */
    String label() {
        return label;
    }
}
