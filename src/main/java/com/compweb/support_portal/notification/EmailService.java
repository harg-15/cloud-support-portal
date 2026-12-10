package com.compweb.support_portal.notification;

import com.compweb.support_portal.comment.CustomerReplyEvent;
import com.compweb.support_portal.ticket.TicketCreatedEvent;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.thymeleaf.ITemplateEngine;
import org.thymeleaf.context.Context;

import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Builds the ticket emails from Thymeleaf templates (src/main/resources/templates/email/)
 * and sends them over SMTP. Throws on failure; the caller decides what a failure means.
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
    public void sendCustomerConfirmation(TicketCreatedEvent ticket) {
        String subject = "[%s] We received your request: %s".formatted(ticket.ticketNo(), oneLine(ticket.subject()));
        String html = templates.process("email/ticket-created-customer", context(ticket));
        send(subject, html, ticket.email(), ticket.ccEmails().toArray(String[]::new));
    }

    /** "New ticket" to the support team, with every field the customer sent. */
    public void sendBackofficeNotification(TicketCreatedEvent ticket) {
        String subject = "[%s] New %s (%s) from %s".formatted(ticket.ticketNo(), label(ticket.complaintType()),
                label(ticket.priority()), oneLine(ticket.organizationName()));
        String html = templates.process("email/ticket-created-backoffice", context(ticket));
        send(subject, html, properties.backoffice());
    }

    /** A support team reply to the customer, with the CC addresses copied. Internal notes never come here. */
    public void sendCustomerReply(CustomerReplyEvent reply) {
        String subject = "[%s] Reply to your request: %s".formatted(reply.ticketNo(), oneLine(reply.subject()));
        Context context = new Context(Locale.ENGLISH);
        context.setVariable("ticketNo", reply.ticketNo());
        context.setVariable("customerName", reply.customerName());
        context.setVariable("subject", reply.subject());
        context.setVariable("reply", reply.reply());
        context.setVariable("authorName", reply.authorName());
        context.setVariable("repliedAt", CREATED_AT.format(reply.repliedAt().atZone(properties.timeZone())));
        String html = templates.process("email/ticket-reply-customer", context);
        send(subject, html, reply.email(), reply.ccEmails().toArray(String[]::new));
    }

    private void send(String subject, String html, String to, String... cc) {
        // The preparator form lets Spring turn the checked MessagingException into its own MailException
        mailSender.send(mimeMessage -> {
            MimeMessageHelper message = new MimeMessageHelper(mimeMessage, StandardCharsets.UTF_8.name());
            message.setFrom(properties.from());
            message.setTo(to);
            if (cc.length > 0) {
                message.setCc(cc);
            }
            message.setSubject(subject);
            message.setText(html, true);   // true = HTML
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
