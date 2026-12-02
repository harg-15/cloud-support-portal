package com.compweb.support_portal.Ticket.dto;

import com.compweb.support_portal.Ticket.TicketStatus;

import java.time.Instant;

public record TicketCreatedResponse(String ticketNo, TicketStatus status, Instant createdAt) {

}
