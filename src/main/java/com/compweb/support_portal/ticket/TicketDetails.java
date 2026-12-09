package com.compweb.support_portal.ticket;

/**
 * The fields a person types into a ticket: the customer when creating it, an admin when editing it.
 *
 * <p>Both request records ({@code CreateTicketRequest} and {@code UpdateTicketRequest}) implement this,
 * so {@link SupportTicket#applyDetails} can copy and clean the values in one place instead of two.
 * A record's accessors ({@code customerName()} …) already match these method names, so the records
 * need no extra code to implement it.
 */
public interface TicketDetails {

    String customerName();

    String email();

    String ccEmails();

    Priority priority();

    ComplaintType complaintType();

    String contactNo();

    String organizationName();

    String cloudUsername();

    String serverNameOrIp();

    String subject();

    String message();
}
