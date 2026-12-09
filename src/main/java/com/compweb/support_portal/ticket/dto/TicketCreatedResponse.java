package com.compweb.support_portal.ticket.dto;

import com.compweb.support_portal.ticket.TicketStatus;

import java.time.Instant;

public record TicketCreatedResponse(String ticketNo, TicketStatus status,
                                    int attachmentCount, Instant createdAt) {
}
