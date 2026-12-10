package com.compweb.support_portal.comment.dto;

import com.compweb.support_portal.comment.CommentType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body of POST /api/admin/tickets/{id}/comments. There is no author field on purpose:
 * the author is always the admin whose token made the request.
 */
public record AddCommentRequest(
        @NotNull CommentType type,
        @NotBlank @Size(max = 5000) String body
) {}
