package com.compweb.support_portal.notification;

import java.util.List;

/** A finished email: recipients, subject and HTML body. */
public record MailDraft(String to, List<String> cc, String subject, String html) {

    public MailDraft {
        cc = List.copyOf(cc);
    }
}
