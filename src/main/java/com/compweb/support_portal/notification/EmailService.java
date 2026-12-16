package com.compweb.support_portal.notification;

import com.compweb.support_portal.comment.CustomerReplyEvent;
import com.compweb.support_portal.ticket.TicketCreatedEvent;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.thymeleaf.ITemplateEngine;
import org.thymeleaf.context.Context;

import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/**
 * Writes the ticket emails from Thymeleaf templates (src/main/resources/templates/email/), and
 * sends a finished email over SMTP. Writing happens when the ticket or reply is saved; sending
 * happens later, from the queue (see {@link EmailWorker}).
 */
@Service
public class EmailService {

    private static final DateTimeFormatter CREATED_AT = DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm z", Locale.ENGLISH);

    private final JavaMailSender mailSender;
    private final ITemplateEngine templates;
    private final AppMailProperties properties;

    public EmailService(JavaMailSender mailSender, ITemplateEngine templates, AppMailProperties properties) {
        this.mailSender = mailSender;
        this.templates = templates;
        this.properties = properties;
    }

    /** "We received your request" to the customer, with the CC addresses copied. */
    public MailDraft customerConfirmation(TicketCreatedEvent ticket) {
        String subject = "[%s] We received your request: %s".formatted(ticket.ticketNo(), oneLine(ticket.subject()));
        String html = templates.process("email/ticket-created-customer", context(ticket));
        return new MailDraft(ticket.email(), ticket.ccEmails(), subject, html);
    }

    /** "New ticket" to the support team, with every field the customer sent. */
    public MailDraft backofficeNotification(TicketCreatedEvent ticket) {
        String subject = "[%s] New %s (%s) from %s".formatted(ticket.ticketNo(), label(ticket.complaintType()),
                label(ticket.priority()), oneLine(ticket.organizationName()));
        String html = templates.process("email/ticket-created-backoffice", context(ticket));
        return new MailDraft(properties.backoffice(), List.of(), subject, html);
    }

    /** A support team reply to the customer, with the CC addresses copied. Internal notes never come here. */
    public MailDraft customerReply(CustomerReplyEvent reply) {
        String subject = "[%s] Reply to your request: %s".formatted(reply.ticketNo(), oneLine(reply.subject()));
        Context context = new Context(Locale.ENGLISH);
        context.setVariable("ticketNo", reply.ticketNo());
        context.setVariable("customerName", reply.customerName());
        context.setVariable("subject", reply.subject());
        context.setVariable("reply", reply.reply());
        context.setVariable("authorName", reply.authorName());
        context.setVariable("repliedAt", CREATED_AT.format(reply.repliedAt().atZone(properties.timeZone())));
        String html = templates.process("email/ticket-reply-customer", context);
        return new MailDraft(reply.email(), reply.ccEmails(), subject, html);
    }

    /** Sends one email over SMTP. Throws a MailException if the server can't be reached or refuses it. */
    void send(OutboxEmail email) {
        // The preparator form lets Spring turn the checked MessagingException into its own MailException
        mailSender.send(mimeMessage -> {
            MimeMessageHelper message = new MimeMessageHelper(mimeMessage, StandardCharsets.UTF_8.name());
            message.setFrom(properties.from());
            if (StringUtils.hasText(properties.replyTo())) {
                message.setReplyTo(properties.replyTo());
            }
            message.setTo(email.getToAddress());
            List<String> cc = email.cc();
            if (!cc.isEmpty()) {
                message.setCc(cc.toArray(String[]::new));
            }
            message.setSubject(email.getSubject());
            message.setText(email.getBody(), true);   // true = HTML
        });
    }

    // Plain values only: the templates never see the event object or call any of its methods
    private Context context(TicketCreatedEvent ticket) {
        Context context = new Context(Locale.ENGLISH);
        context.setVariable("ticketNo", ticket.ticketNo());
        context.setVariable("customerName", ticket.customerName());
        context.setVariable("email", ticket.email());
        context.setVariable("ccEmails", String.join(", ", ticket.ccEmails()));
        context.setVariable("priority", label(ticket.priority()));
        context.setVariable("complaintType", label(ticket.complaintType()));
        context.setVariable("contactNo", ticket.contactNo());
        context.setVariable("organizationName", ticket.organizationName());
        context.setVariable("cloudUsername", ticket.cloudUsername());
        context.setVariable("serverNameOrIp", ticket.serverNameOrIp());
        context.setVariable("subject", ticket.subject());
        context.setVariable("message", ticket.message());
        context.setVariable("attachmentCount", ticket.attachmentCount());
        context.setVariable("createdAt", CREATED_AT.format(ticket.createdAt().atZone(properties.timeZone())));
        return context;
    }

    // PURCHASE_ORDER -> "Purchase order"
    static String label(Enum<?> value) {
        String words = value.name().replace('_', ' ').toLowerCase(Locale.ROOT);
        return Character.toUpperCase(words.charAt(0)) + words.substring(1);
    }

    // A subject line is one line: collapse any newlines or tabs the customer typed
    static String oneLine(String text) {
        return text.strip().replaceAll("\\s+", " ");
    }
}
