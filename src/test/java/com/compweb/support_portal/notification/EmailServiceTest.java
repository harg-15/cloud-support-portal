package com.compweb.support_portal.notification;

import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class EmailServiceTest {

    @Test
    void labelsEnumValuesForPeople() {
        assertThat(EmailService.label(ComplaintType.PURCHASE_ORDER)).isEqualTo("Purchase order");
        assertThat(EmailService.label(Priority.HIGH)).isEqualTo("High");
    }

    @Test
    void keepsSubjectLinesOnOneLine() {
        // A newline in a subject header could otherwise start a new header
        assertThat(EmailService.oneLine("  Server down\r\nBcc: someone@else.com\tnow ")).isEqualTo("Server down Bcc: someone@else.com now");
    }
}
