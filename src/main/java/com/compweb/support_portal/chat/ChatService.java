package com.compweb.support_portal.chat;

import com.compweb.support_portal.chat.dto.ChatRequest;
import com.compweb.support_portal.chat.dto.ChatTurn;
import com.compweb.support_portal.common.ApiException;
import com.compweb.support_portal.ratelimit.RateLimitProperties;
import com.compweb.support_portal.ratelimit.RateLimiter;
import com.compweb.support_portal.ratelimit.TooManyRequestsException;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;

/**
 * Answers one customer message with the AI provider, streamed as server-sent events:
 * {@code notice} (what was hidden for privacy), {@code text} (pieces of the reply as they come),
 * {@code action} (the status form or a request draft), then {@code done}, or {@code error}.
 *
 * <p>Nothing is stored and no message is logged; the log line for a reply has only its outcome,
 * duration and length.
 */
@Service
public class ChatService {

    private static final Logger log = LoggerFactory.getLogger(ChatService.class);

    static final String UNAVAILABLE = "The assistant can't answer right now. You can still send a support request "
            + "with the form, or call 022-40223811.";

    static final String STATUS_REPLY = "Sure. Enter the ticket number and the email address you used on the "
            + "request, and you'll see where it is and the team's replies.";

    private final ChatClient chatClient;
    private final ChatProperties properties;
    private final RateLimiter limiter;
    private final RateLimitProperties limits;
    private final MeterRegistry metrics;
    private final String systemPrompt;

    public ChatService(ChatClient.Builder chatClient, ChatProperties properties, HelpArticles articles,
                       RateLimiter limiter, RateLimitProperties limits, MeterRegistry metrics) {
        this.chatClient = chatClient.build();
        this.properties = properties;
        this.limiter = limiter;
        this.limits = limits;
        this.metrics = metrics;
        this.systemPrompt = read("chat/system-prompt.md") + articles.text();
    }

    public boolean enabled() {
        return properties.enabled();
    }

    public Flux<ServerSentEvent<Map<String, Object>>> reply(ChatRequest request, String client) {
        if (!properties.enabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Assistant off", "The assistant is turned off.");
        }
        List<ChatTurn> turns = request.messages();
        check(turns);
        limit(client);

        List<Message> messages = new ArrayList<>();
        Set<Redactor.Kind> hiddenNow = Set.of();
        for (int i = 0; i < turns.size(); i++) {
            ChatTurn turn = turns.get(i);
            Redactor.Result clean = Redactor.redact(turn.text());
            messages.add(turn.role() == ChatTurn.Role.USER
                    ? new UserMessage(clean.text())
                    : new AssistantMessage(clean.text()));
            if (i == turns.size() - 1) hiddenNow = clean.hidden();
        }

        // Every message, not just the last: the browser sends the whole chat, so an "assistant"
        // message could be made up too
        if (turns.stream().anyMatch(turn -> OffLimits.matches(turn.text()))) {
            finish(Timer.start(metrics), "refused", turns.size(), OffLimits.REFUSAL.length());
            return Flux.just(event("text", Map.of("text", OffLimits.REFUSAL)), event("done", Map.of()));
        }
        if (StatusQuestion.matches(turns.getLast().text())) {
            finish(Timer.start(metrics), "status_check", turns.size(), STATUS_REPLY.length());
            return Flux.just(
                    event("text", Map.of("text", STATUS_REPLY)),
                    event("action", new ChatAction.StatusCheck().toJson()),
                    event("done", Map.of()));
        }

        long customerMessages = turns.stream().filter(t -> t.role() == ChatTurn.Role.USER).count();
        AssistantActions actions = new AssistantActions(HandOver.allowed(turns.getLast().text(), customerMessages));
        Timer.Sample timer = Timer.start(metrics);
        AtomicBoolean answered = new AtomicBoolean();
        int[] length = {0};

        Flux<ServerSentEvent<Map<String, Object>>> notice = hiddenNow.isEmpty() ? Flux.empty()
                : Flux.just(event("notice", Map.of("hidden", Redactor.describe(hiddenNow))));

        Flux<ServerSentEvent<Map<String, Object>>> text = chatClient.prompt()
                .system(systemPrompt)
                .messages(messages)
                .tools(actions)
                .stream()
                .content()
                .filter(piece -> !piece.isEmpty())
                .doOnNext(piece -> {
                    answered.set(true);
                    length[0] += piece.length();
                })
                .map(piece -> event("text", Map.of("text", piece)));

        Flux<ServerSentEvent<Map<String, Object>>> end = Flux.defer(() -> {
            String outcome = actions.action()
                    .map(action -> action instanceof ChatAction.StatusCheck ? "status_check" : "request_draft")
                    .orElse(answered.get() ? "answered" : "empty");
            finish(timer, outcome, turns.size(), length[0]);
            if ("empty".equals(outcome)) {
                return Flux.just(event("error", Map.of("message", UNAVAILABLE)));
            }
            return Flux.concat(
                    Flux.fromStream(actions.action().stream().map(action -> event("action", action.toJson()))),
                    Flux.just(event("done", Map.of())));
        });

        return Flux.concat(notice, text, end)
                .timeout(properties.replyTimeout())
                .onErrorResume(ex -> {
                    String outcome = ex instanceof TimeoutException ? "timeout" : "error";
                    finish(timer, outcome, turns.size(), length[0]);
                    // The exception's class only: its message can quote the provider's response
                    log.warn("Assistant reply failed: {}", ex.getClass().getSimpleName());
                    return Flux.just(event("error", Map.of("message", UNAVAILABLE)));
                });
    }

    private void check(List<ChatTurn> turns) {
        if (turns.getLast().role() != ChatTurn.Role.USER) {
            throw ApiException.badRequest("The last message must be the customer's.");
        }
        long customerMessages = turns.stream().filter(t -> t.role() == ChatTurn.Role.USER).count();
        if (customerMessages > properties.maxTurns()) {
            throw ApiException.badRequest("This chat has reached its length limit. Start a new chat to go on.");
        }
        boolean tooLong = turns.stream()
                .anyMatch(t -> t.role() == ChatTurn.Role.USER && t.text().length() > properties.maxMessageLength());
        if (tooLong) {
            throw ApiException.badRequest("Keep each message under " + properties.maxMessageLength() + " characters.");
        }
    }

    private void limit(String client) {
        limiter.tryConsume("chat:client:" + client, limits.chatMessagesPerClient()).ifPresent(wait -> {
            throw new TooManyRequestsException("You've sent a lot of messages in a short time. Please wait "
                    + TooManyRequestsException.roughly(wait) + " and try again.", wait);
        });
        limiter.tryConsume("chat:site", limits.chatMessagesSiteWide()).ifPresent(wait -> {
            log.warn("Site-wide assistant limit reached; turning chats away for {}", wait);
            throw new TooManyRequestsException("The assistant is very busy right now. Please try again in "
                    + TooManyRequestsException.roughly(wait) + ", or send a request with the form.", wait);
        });
    }

    private void finish(Timer.Sample timer, String outcome, int turns, int length) {
        long nanos = timer.stop(Timer.builder("portal.chat.replies")
                .description("Assistant replies by outcome")
                .tag("outcome", outcome)
                .register(metrics));
        log.info("Assistant reply: {} in {} ms ({} messages in the chat, {} characters)",
                outcome, Duration.ofNanos(nanos).toMillis(), turns, length);
    }

    private static ServerSentEvent<Map<String, Object>> event(String name, Map<String, Object> data) {
        return ServerSentEvent.<Map<String, Object>>builder(data).event(name).build();
    }

    private static String read(String path) {
        try {
            return new ClassPathResource(path).getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }
}
