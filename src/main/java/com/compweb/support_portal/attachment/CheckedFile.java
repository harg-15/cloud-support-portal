package com.compweb.support_portal.attachment;

import org.springframework.web.multipart.MultipartFile;

public record CheckedFile(MultipartFile file, String contentType, String extension) {
}
