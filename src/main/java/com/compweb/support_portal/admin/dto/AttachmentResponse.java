package com.compweb.support_portal.admin.dto;

/**
 * One attachment as the admin API shows it.
 * The stored file name stays on the server, so clients can only fetch files through the API.
 */
public record AttachmentResponse(Long id, String originalFileName, String contentType, long sizeBytes) {
}
