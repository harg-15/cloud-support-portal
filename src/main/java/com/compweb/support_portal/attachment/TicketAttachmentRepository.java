package com.compweb.support_portal.attachment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TicketAttachmentRepository extends JpaRepository<TicketAttachment, Long> {

    /**
     * Finds an attachment only if it belongs to the given ticket and that ticket isn't deleted.
     * Checking the ticket id stops a URL like /tickets/1/attachments/99 from serving another ticket's file.
     */
    Optional<TicketAttachment> findByIdAndTicketIdAndTicketDeletedAtIsNull(Long id, Long ticketId);
}
