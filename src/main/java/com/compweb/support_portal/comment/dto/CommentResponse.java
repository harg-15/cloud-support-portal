package com.compweb.support_portal.comment.dto;

import com.compweb.support_portal.comment.CommentType;
import com.compweb.support_portal.comment.TicketComment;

import java.time.Instant;

public record CommentResponse(
        Long id,
        CommentType type,
        String body,
        String authorName,
        Instant createdAt) {

    public static CommentResponse from(TicketComment comment) {
        return new CommentResponse(comment.getId(), comment.getType(), comment.getBody(),
                comment.getAuthor().getName(), comment.getCreatedAt());
    }
}
