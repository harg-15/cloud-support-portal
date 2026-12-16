package com.compweb.support_portal.chat;

import java.util.regex.Pattern;

/**
 * Whether the assistant may hand a problem to the team straight away instead of trying to fix it
 * first: the problem is urgent, the customer wants something bought or changed, or asks for a person.
 */
final class HandOver {

    private static final Pattern RIGHT_AWAY = Pattern.compile("(?i)"
            // urgent: security, lost data, everyone affected
            + "\\b(ransom\\w*|virus|malware|hack(ed|er)?|phishing|breach|encrypted|\\.locked|deleted|lost (all|our|my) )"
            + "|\\b(urgent|emergency|asap|immediately)\\b"
            + "|\\b(everyone|whole (office|team|floor|company)|all (users|staff|employees|systems))\\b"
            + "|\\b(server|website|site|internet|network) (is |went )?(down|offline)\\b"
            // buying, renewing or changing something
            + "|\\b(buy|purchase|order|quotation|quote|renew\\w*|licen[cs]es?|upgrade|new (user|mailbox|email id|domain|server))\\b"
            + "|\\b(add|create|remove|delete) (a |an |\\d+ )?(new )?(user|mailbox|email|account|id)s?\\b"
            // a person
            + "|\\b(person|human|someone|engineer|technician|agent|executive|call me|call back|callback|visit)\\b");

    private HandOver() {
    }

    /** True from the customer's second message on, or at once when the first one is one of the cases above. */
    static boolean allowed(String lastMessage, long customerMessages) {
        return customerMessages > 1 || RIGHT_AWAY.matcher(lastMessage).find();
    }
}
