package com.compweb.support_portal.comment;

/** What a comment on a ticket is, which decides who gets to see it. */
public enum CommentType {
    /** Seen only by the support team in the admin app. Never emailed. */
    INTERNAL_NOTE,
    /** Emailed to the customer and their CC addresses. */
    CUSTOMER_REPLY
}
