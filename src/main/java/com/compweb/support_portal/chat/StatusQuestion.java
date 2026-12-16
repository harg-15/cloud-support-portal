package com.compweb.support_portal.chat;

import java.util.regex.Pattern;

/**
 * Spots a customer asking about a request they already sent ("status of CW-20261216-0001", "any
 * update on my complaint?"). Those get the status form straight away, without the AI: it's
 * instant, and a small model can't then show the form for a brand-new problem by mistake.
 */
final class StatusQuestion {

    private static final Pattern TICKET_NO = Pattern.compile("(?i)\\bCW-\\d{8}-\\d{4,}\\b");
    private static final String REQUEST = "\\b(request|ticket|complaint|case)s?\\b";
    private static final Pattern ABOUT_REQUEST = Pattern.compile("(?i)" + REQUEST);
    private static final Pattern STATUS_WORD = Pattern.compile("(?i)\\b(status|progress)\\b");
    private static final Pattern ANY_UPDATE = Pattern.compile("(?i)\\b(any|an)\\s+updates?\\b|\\bupdate on\\b");
    private static final Pattern CHECK_MINE = Pattern.compile(
            "(?i)\\b(check|track|follow up on)\\b.{0,30}\\b(my|a|the|our)\\s+(request|ticket|complaint)s?\\b");
    // Hindi in Latin letters: "request ka status", "complaint ka kya hua"
    private static final Pattern HINDI = Pattern.compile("(?i)" + REQUEST + ".{0,20}\\b(status|kya hua)\\b");

    private StatusQuestion() {
    }

    static boolean matches(String message) {
        if (TICKET_NO.matcher(message).find() || CHECK_MINE.matcher(message).find() || HINDI.matcher(message).find()) {
            return true;
        }
        boolean aboutRequest = ABOUT_REQUEST.matcher(message).find();
        return aboutRequest && (STATUS_WORD.matcher(message).find() || ANY_UPDATE.matcher(message).find());
    }
}
