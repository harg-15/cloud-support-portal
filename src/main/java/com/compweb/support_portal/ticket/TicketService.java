package com.compweb.support_portal.ticket;

import com.compweb.support_portal.ticket.dto.CreateTicketRequest;
import com.compweb.support_portal.ticket.dto.TicketCreatedResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.stream.Collectors;

@Service
public class TicketService {

    private final SupportTicketRepository repository;
    private final TicketNumberGenerator numberGenerator;

    public TicketService(SupportTicketRepository repository, TicketNumberGenerator numberGenerator) {
        this.repository = repository;
        this.numberGenerator = numberGenerator;
    }

    @Transactional
    public TicketCreatedResponse create(CreateTicketRequest req) {
        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNo(numberGenerator.next());
        ticket.setCustomerName(req.customerName().trim());
        ticket.setEmail(req.email().trim().toLowerCase());
        ticket.setCcEmails(normalizeEmails(req.ccEmails()));
        ticket.setPriority(req.priority());
        ticket.setComplaintType(req.complaintType());
        ticket.setContactNo(req.contactNo().trim());
        ticket.setOrganizationName(req.organizationName().trim());
        ticket.setCloudUsername(req.cloudUsername().trim());
        ticket.setServerNameOrIp(req.serverNameOrIp().trim());
        ticket.setSubject(req.subject().trim());
        ticket.setMessage(req.message());

        SupportTicket saved = repository.save(ticket);
        return new TicketCreatedResponse(saved.getTicketNo(), saved.getStatus(), saved.getCreatedAt());
    }

    // " A@x.com , b@y.com,a@x.com " → "a@x.com,b@y.com"
    private static String normalizeEmails(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(String::toLowerCase)
                .distinct()
                .collect(Collectors.joining(","));
    }
}
