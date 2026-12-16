package com.compweb.support_portal.chat;

import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;

/**
 * The tools the model may call, one instance per reply. Calling one only records what the
 * website should show; nothing is read from or written to the database. Everything the model
 * passes in is treated as untrusted input: trimmed, shortened, cleaned of personal details and
 * mapped onto the allowed values.
 */
public class AssistantActions {

    static final int SUBJECT_LENGTH = 120;
    static final int DESCRIPTION_LENGTH = 3000;

    private final AtomicReference<ChatAction> action = new AtomicReference<>();
    private final boolean mayHandOver;

    /**
     * @param mayHandOver whether a request may be prepared now. Not on the customer's first
     *                    message about an everyday problem: the assistant tries to fix it first.
     */
    public AssistantActions(boolean mayHandOver) {
        this.mayHandOver = mayHandOver;
    }

    @Tool(name = "prepare_support_request", description = """
            Prepares a support request for the CompWeb team, which the customer reviews and sends. \
            Use it when your steps did not fix the problem, when it is urgent (an outage, a possible \
            security problem, lost data), when the customer asks for a person, or when they want \
            something bought, renewed, added or changed.""")
    public String prepareSupportRequest(
            @ToolParam(description = "Short summary, at most 12 words, e.g. Outlook keeps asking for the password")
            String subject,
            @ToolParam(description = "The problem, since when, who is affected, any error message, and the steps already tried. Never a password")
            String description,
            @ToolParam(description = "COMPLAINT if something is broken, PURCHASE_ORDER to buy or renew, REQUIREMENT for something new or a change")
            String requestType,
            @ToolParam(description = "HIGH if work has stopped for many people, a server or website is down, or there may be a security problem; MEDIUM if one person or one function is affected; LOW for questions and small changes")
            String priority) {
        if (!mayHandOver) {
            return "Not yet. Don't mention a request. First help the customer fix it: ask one short "
                    + "question if the problem isn't clear, or give up to three numbered steps from the HELP "
                    + "ARTICLES and ask whether they fixed it.";
        }
        ChatAction.RequestDraft draft = new ChatAction.RequestDraft(
                clean(subject, SUBJECT_LENGTH, "Support request"),
                clean(description, DESCRIPTION_LENGTH, ""),
                parse(ComplaintType.class, requestType, ComplaintType.COMPLAINT),
                parse(Priority.class, priority, Priority.MEDIUM));
        action.set(draft);
        return "Done: the request is shown under your reply with a Continue button, and the form asks for "
                + "everything else. Reply with one short sentence only, for example: \"I've got a request ready for "
                + "our team below. Check it, press Continue and send it.\" Don't list fields or ask for details.";
    }

    public Optional<ChatAction> action() {
        return Optional.ofNullable(action.get());
    }

    static String clean(String value, int maxLength, String fallback) {
        if (value == null) return fallback;
        // Control characters out (a newline is fine in a description), personal details hidden
        String text = Redactor.redact(value.replaceAll("[\\p{Cntrl}&&[^\\n]]", " ")).text().strip();
        if (text.isEmpty()) return fallback;
        return text.length() <= maxLength ? text : text.substring(0, maxLength - 1).strip() + "…";
    }

    static <E extends Enum<E>> E parse(Class<E> type, String value, E fallback) {
        if (value == null) return fallback;
        try {
            return Enum.valueOf(type, value.strip().toUpperCase(Locale.ROOT).replace(' ', '_'));
        } catch (IllegalArgumentException ex) {
            return fallback;
        }
    }
}
