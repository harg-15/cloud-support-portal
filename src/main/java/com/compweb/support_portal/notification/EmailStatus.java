package com.compweb.support_portal.notification;

public enum EmailStatus {
    /** Saved, not handed to RabbitMQ yet */
    PENDING,
    /** In a RabbitMQ queue, waiting to be sent or retried */
    QUEUED,
    /** The mail server accepted it */
    SENT,
    /** Every attempt failed */
    FAILED
}
