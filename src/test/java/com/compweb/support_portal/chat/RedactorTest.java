package com.compweb.support_portal.chat;

import static org.assertj.core.api.Assertions.assertThat;

import com.compweb.support_portal.chat.Redactor.Kind;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class RedactorTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "my email is rahul.sharma@customer.co.in | my email is [email address]",
            "call me on +91 98765 43210 | call me on [phone number]",
            "call 022-40223811 please | call [phone number] please",
            "card 4111 1111 1111 1111 was charged | card [card number] was charged",
            "PAN ABCDE1234F | PAN [PAN]",
            "my password is Summer@2026 now | my password is [hidden] now",
            "pwd: x9y8z7 | pwd: [hidden]",
            "the OTP 482913 didn't come | the OTP [hidden] didn't come",
            "PIN = 4821. | PIN = [hidden]."
    })
    void hidesPersonalDetailsAndSecrets(String text, String expected) {
        assertThat(Redactor.redact(text).text()).isEqualTo(expected);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "Outlook keeps asking for my password since this morning",
            "my password is wrong",
            "I forgot the password",
            "server 192.168.1.20 is down since 10.30",
            "error 0x80070005 on 16-12-2026",
            "ticket CW-20261216-0001",
            "pin 2 of 3 on the switch"
    })
    void leavesEverydayTextAlone(String text) {
        Redactor.Result result = Redactor.redact(text);
        assertThat(result.text()).isEqualTo(text);
        assertThat(result.hidden()).isEmpty();
    }

    @Test
    void saysWhatWasHidden() {
        Redactor.Result result = Redactor.redact("mail a@b.com, password: Abc#12345");
        assertThat(result.hidden()).containsExactlyInAnyOrder(Kind.EMAIL, Kind.SECRET);
        assertThat(Redactor.describe(result.hidden())).isEqualTo("email,secret");
    }

    @Test
    void onlyRealCardNumbersAreCards() {
        assertThat(Redactor.luhn("4111111111111111")).isTrue();
        assertThat(Redactor.luhn("4111111111111112")).isFalse();
    }
}
