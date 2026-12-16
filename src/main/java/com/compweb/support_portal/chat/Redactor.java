package com.compweb.support_portal.chat;

import java.util.EnumSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Hides personal and secret details in a message before it goes to the AI provider: email
 * addresses, phone and card numbers, PAN numbers, and anything that follows "password", "OTP"
 * or "PIN". The assistant never needs them to help, and the website tells the customer what
 * was hidden.
 */
public final class Redactor {

    public enum Kind { EMAIL, PHONE, CARD, PAN, SECRET }

    public record Result(String text, Set<Kind> hidden) {
    }

    // "password is Abc@123", "pwd: x9y8", "pin = 4821": a word that names a secret, then "is", ":" or "=",
    // then a value with a digit or a symbol, so "my password is wrong" stays as it is
    private static final Pattern SECRET = Pattern.compile(
            "(?i)\\b(password|passwd|pwd|passcode|pin|otp)\\b(\\s*(?:is|was|:|=)\\s*|\\s+)(\\S*[\\d\\p{Punct}]\\S*)");
    private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+");
    private static final Pattern PAN = Pattern.compile("\\b[A-Z]{5}[0-9]{4}[A-Z]\\b");
    // Runs of digits with optional spaces, dashes, dots or brackets, e.g. +91 98765 43210, 4111-1111-1111-1111.
    // Not when joined to a word, so ticket numbers like CW-20261216-0001 stay.
    private static final Pattern NUMBER = Pattern.compile("(?<![\\w-])\\+?\\(?\\d[\\d ().-]{7,}\\d(?![\\w-])");

    private Redactor() {
    }

    public static Result redact(String text) {
        Set<Kind> hidden = EnumSet.noneOf(Kind.class);
        String result = replace(SECRET, text, m -> {
            String value = m.group(3).replaceAll("[.,;!?)]+$", "");
            // Without "is", ":" or "=", only a code of 4-8 digits counts ("OTP 482913"), not "pin 2 of 3"
            boolean separated = !m.group(2).isBlank();
            if (value.length() < 4 || (!separated && !value.matches("\\d{4,8}"))) {
                return m.group();
            }
            hidden.add(Kind.SECRET);
            return m.group(1) + m.group(2) + "[hidden]" + m.group(3).substring(value.length());
        });
        result = replace(EMAIL, result, m -> {
            hidden.add(Kind.EMAIL);
            return "[email address]";
        });
        result = replace(PAN, result, m -> {
            hidden.add(Kind.PAN);
            return "[PAN]";
        });
        result = replace(NUMBER, result, m -> {
            String digits = m.group().replaceAll("\\D", "");
            if (digits.length() >= 13 && digits.length() <= 19 && luhn(digits)) {
                hidden.add(Kind.CARD);
                return "[card number]";
            }
            if (digits.length() >= 10 && digits.length() <= 13) {
                hidden.add(Kind.PHONE);
                return "[phone number]";
            }
            if (digits.length() > 13) {
                hidden.add(Kind.PHONE);   // a long number we can't place: an account or ID number
                return "[number]";
            }
            return m.group();             // dates, IP addresses, error codes stay
        });
        return new Result(result, hidden);
    }

    private interface Replacement {
        String apply(Matcher match);
    }

    private static String replace(Pattern pattern, String text, Replacement replacement) {
        Matcher matcher = pattern.matcher(text);
        StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            matcher.appendReplacement(out, Matcher.quoteReplacement(replacement.apply(matcher)));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    // The checksum every payment card number passes, so a random long number isn't called a card
    static boolean luhn(String digits) {
        int sum = 0;
        boolean twice = false;
        for (int i = digits.length() - 1; i >= 0; i--) {
            int d = digits.charAt(i) - '0';
            if (twice) {
                d *= 2;
                if (d > 9) d -= 9;
            }
            sum += d;
            twice = !twice;
        }
        return sum % 10 == 0;
    }

    static String describe(Set<Kind> kinds) {
        return kinds.stream().map(k -> k.name().toLowerCase(Locale.ROOT)).sorted().reduce((a, b) -> a + "," + b).orElse("");
    }
}
