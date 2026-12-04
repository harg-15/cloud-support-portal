package com.compweb.support_portal.admin;

import com.compweb.support_portal.admin.dto.TicketDetailResponse;
import com.compweb.support_portal.attachment.TicketAttachment;
import com.compweb.support_portal.ticket.SupportTicket;
import com.compweb.support_portal.ticket.TicketStatus;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;

class AdminTicketMapperTest {

    @Test
    void detailCarriesAllowedNextStatusesAndAttachments() {
        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNo("CW-20261203-0001");
        ticket.setStatus(TicketStatus.RESOLVED);
        TicketAttachment file = new TicketAttachment();
        file.setId(7L);
        file.setOriginalFileName("error.png");
        file.setContentType("image/png");
        file.setSizeBytes(183_422);
        ticket.addAttachment(file);

        TicketDetailResponse detail = AdminTicketMapper.toDetail(ticket);

        assertEquals(Set.of(TicketStatus.IN_PROGRESS, TicketStatus.CLOSED), detail.allowedNextStatuses());
        assertEquals(1, detail.attachments().size());
        assertEquals(7L, detail.attachments().getFirst().id());
        assertEquals("error.png", detail.attachments().getFirst().originalFileName());
    }

    @Test
    void closedTicketHasNoAllowedMoves() {
        SupportTicket ticket = new SupportTicket();
        ticket.setStatus(TicketStatus.CLOSED);

        assertEquals(Set.of(), AdminTicketMapper.toDetail(ticket).allowedNextStatuses());
    }
}
