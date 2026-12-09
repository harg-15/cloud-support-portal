package com.compweb.support_portal.attachment;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.unit.DataSize;

@ConfigurationProperties(prefix = "app.attachments")
public record AttachmentProperties(String storageDir, int maxFiles, DataSize maxTotalSize) {
}
