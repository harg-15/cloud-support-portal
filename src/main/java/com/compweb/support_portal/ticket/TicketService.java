package com.compweb.support_portal.ticket;

import com.compweb.support_portal.attachment.AttachmentStorage;
import com.compweb.support_portal.attachment.CheckedFile;
import com.compweb.support_portal.attachment.TicketAttachment;
import com.compweb.support_portal.ticket.dto.CreateTicketRequest;
import com.compweb.support_portal.ticket.dto.TicketCreatedResponse;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;

@Service
public class TicketService {

    private final SupportTicketRepository repository;
    private final TicketNumberGenerator numberGenerator;
    private final AttachmentStorage attachmentStorage;
    private final ApplicationEventPublisher events;

    public TicketService(SupportTicketRepository repository, TicketNumberGenerator numberGenerator,
                         AttachmentStorage attachmentStorage, ApplicationEventPublisher events) {
        this.repository = repository;
        this.numberGenerator = numberGenerator;
        this.attachmentStorage = attachmentStorage;
        this.events = events;
    }

    @Transactional
    public TicketCreatedResponse create(CreateTicketRequest req, List<MultipartFile> files) {
        // 1. Validate files first: a bad file fails fast, before anything is written
        List<CheckedFile> checkedFiles = attachmentStorage.validate(files);

        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNo(numberGenerator.next());
        ticket.applyDetails(req);   // copies and cleans the typed-in fields

        // 2. If the transaction does NOT commit, delete the files we wrote
        List<String> storedNames = new ArrayList<>();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    storedNames.forEach(attachmentStorage::deleteQuietly);
                }
            }
        });

        // 3. Store each file and attach its record to the ticket
        for (CheckedFile checked : checkedFiles) {
            String storedName = attachmentStorage.store(checked);
            storedNames.add(storedName);

            TicketAttachment attachment = new TicketAttachment();
            attachment.setOriginalFileName(AttachmentStorage.safeOriginalName(checked.file()));
            attachment.setStoredFileName(storedName);
            attachment.setContentType(checked.contentType());
            attachment.setSizeBytes(checked.file().getSize());
            ticket.addAttachment(attachment);
        }

        SupportTicket saved = repository.save(ticket);   // cascade saves the attachments too

        // 4. Announce the new ticket. The email listener only runs once this transaction has
        //    committed, so a ticket that rolls back never sends an email.
        events.publishEvent(TicketCreatedEvent.from(saved));

        return new TicketCreatedResponse(saved.getTicketNo(), saved.getStatus(),
                saved.getAttachments().size(), saved.getCreatedAt());
    }
}
