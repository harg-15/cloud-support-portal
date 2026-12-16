package com.compweb.support_portal.chat;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class StatusQuestionTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "What's the status of my request CW-20261216-0001?",
            "cw-20261216-0001",
            "I raised a request yesterday, is there any update?",
            "Any update on my complaint?",
            "Check a request I sent",
            "can you track my ticket",
            "what is the progress of our ticket",
            "meri request ka status kya hai",
            "complaint ka kya hua"
    })
    void asksAboutARequestAlreadySent(String message) {
        assertThat(StatusQuestion.matches(message)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "Outlook keeps asking for my password since this morning",
            "My printer is not printing anything",
            "We need to update Windows on 10 PCs, please raise a request",
            "I want to raise a request for a new email ID",
            "Our website shows a 502 error",
            "What is the status code 403 on my website?",
            "Who is the PM of India?"
    })
    void anythingElseGoesToTheAssistant(String message) {
        assertThat(StatusQuestion.matches(message)).isFalse();
    }
}
