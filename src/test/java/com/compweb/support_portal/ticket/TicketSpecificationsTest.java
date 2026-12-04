package com.compweb.support_portal.ticket;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class TicketSpecificationsTest {

    @Test
    void searchBecomesLowerCaseContainsPattern() {
        assertEquals("%rahul sharma%", TicketSpecifications.containsPattern("  Rahul Sharma "));
    }

    @Test
    void likeWildcardsAreEscaped() {
        assertEquals("%100\\%%", TicketSpecifications.containsPattern("100%"));
        assertEquals("%srv\\_01%", TicketSpecifications.containsPattern("srv_01"));
        assertEquals("%a\\\\b%", TicketSpecifications.containsPattern("a\\b"));
    }
}
