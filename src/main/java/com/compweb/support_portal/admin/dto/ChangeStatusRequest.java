package com.compweb.support_portal.admin.dto;

import com.compweb.support_portal.ticket.TicketStatus;
import jakarta.validation.constraints.NotNull;

/**
 * Body of PATCH /api/admin/tickets/{id}/status, e.g. {"status": "IN_PROGRESS"}.
 * An unknown value like "DONE" never reaches this record: JSON parsing rejects it with a 400 first.
 */
public record ChangeStatusRequest(@NotNull TicketStatus status) {
}
