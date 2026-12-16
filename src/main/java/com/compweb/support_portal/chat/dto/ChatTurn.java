package com.compweb.support_portal.chat.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * One message of the conversation, as the website keeps it. The server stores no chats, so the
 * website sends the whole conversation each time. A customer could edit the assistant's earlier
 * replies; that gains nothing, because the assistant can't do or see more than the customer can
 * on the public pages themselves.
 */
public record ChatTurn(@NotNull Role role, @NotBlank @Size(max = 6000) String text) {

    public enum Role { USER, ASSISTANT }
}
