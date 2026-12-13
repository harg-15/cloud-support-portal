package com.compweb.support_portal.team;

import com.compweb.support_portal.common.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/** The rules for a password someone chooses, and the temporary passwords admins hand out. */
@Component
public class Passwords {

    static final int MIN_LENGTH = 10;
    // BCrypt only reads the first 72 bytes; anything longer would be silently cut
    static final int MAX_BYTES = 72;

    // No 0/O, 1/l/I: temporary passwords get read out or typed from a note
    private static final String ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int TEMPORARY_LENGTH = 16;

    private final SecureRandom random = new SecureRandom();

    /** 16 characters from 56: about 93 bits, far beyond guessing even without the login limits. */
    public String temporary() {
        StringBuilder password = new StringBuilder(TEMPORARY_LENGTH);
        for (int i = 0; i < TEMPORARY_LENGTH; i++) {
            password.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return password.toString();
    }

    /** Throws a 400 explaining what's wrong with a password someone picked. */
    public void check(String password, String email) {
        if (password.length() < MIN_LENGTH) {
            throw invalid("Use at least " + MIN_LENGTH + " characters.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw invalid("Use at most " + MAX_BYTES + " characters.");
        }
        if (password.isBlank() || password.chars().distinct().count() < 4) {
            throw invalid("Choose a password that's harder to guess.");
        }
        String lower = password.toLowerCase(Locale.ROOT);
        String localPart = email.toLowerCase(Locale.ROOT).split("@")[0];
        if (lower.contains(email.toLowerCase(Locale.ROOT)) || (localPart.length() >= 4 && lower.contains(localPart))) {
            throw invalid("Don't use your email address in your password.");
        }
    }

    private static ApiException invalid(String detail) {
        return new ApiException(HttpStatus.BAD_REQUEST, "Weak password", detail);
    }
}
