package com.compweb.support_portal.admin.dto;

import org.springframework.core.io.Resource;

/** A stored attachment ready to send: its bytes plus what the HTTP headers need. */
public record AttachmentFile(Resource content, String contentType, String originalFileName) {
}
