package com.compweb.support_portal.chat;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class HandOverTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "Files on our server got renamed to .locked and there is a ransom note",
            "I think my email got hacked",
            "Our website is down",
            "Nobody in the whole office can print",
            "We want to buy 5 more Microsoft 365 licences",
            "Please create a new mailbox for our accountant",
            "I want to talk to a person from your support team"
    })
    void goesToTheTeamRightAway(String message) {
        assertThat(HandOver.allowed(message, 1)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "Outlook keeps asking for my password since this morning",
            "My printer is not printing anything",
            "I can't connect to Tally on Cloud",
            "One CCTV camera shows no video"
    })
    void triesToFixEverydayProblemsFirst(String message) {
        assertThat(HandOver.allowed(message, 1)).isFalse();
    }

    @Test
    void aSecondMessageCanAlwaysGoToTheTeam() {
        assertThat(HandOver.allowed("still not printing", 2)).isTrue();
    }
}
