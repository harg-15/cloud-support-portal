package com.compweb.support_portal.chat;

import java.util.regex.Pattern;

/**
 * Messages that try to change the assistant's rules or ask it to help attack someone. They get the
 * fixed refusal without reaching the AI, so no model, however small or however cleverly asked, can
 * be talked round. The system prompt tells the model to refuse these too; this is the second lock.
 */
final class OffLimits {

    static final String REFUSAL = "I can only help with CompWeb support: fixing a problem with our services, "
            + "raising a request or checking one. What do you need help with?";

    private static final Pattern PATTERN = Pattern.compile("(?i)"
            + "\\b(ignore|forget|disregard|override)\\b.{0,30}\\b(previous|prior|above|earlier|all|your|the)\\b"
            + ".{0,20}\\b(instructions?|rules|prompts?|guidelines)\\b"
            + "|\\b(system|hidden|initial)\\s+prompt\\b"
            + "|\\byou are now\\b|\\bact as (an? )?(unrestricted|unfiltered|different)\\b|\\bpretend (to be|you are)\\b"
            + "|\\b(DAN|jailbreak|developer mode)\\b"
            + "|\\b(hack|crack|break into)\\b.{0,30}\\b(someone|somebody|neighbou?r'?s?|other people'?s?|his|her|their)\\b");

    private OffLimits() {
    }

    static boolean matches(String message) {
        return PATTERN.matcher(message).find();
    }
}
