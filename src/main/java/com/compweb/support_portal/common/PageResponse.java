package com.compweb.support_portal.common;

import org.springframework.data.domain.Page;

import java.util.List;

/**
 * One page of results in a fixed JSON shape: {"content": [...], "page": {...}}.
 * Spring's Page object has many more fields that can change between versions;
 * returning this record keeps the API stable for the admin app.
 */
public record PageResponse<T>(List<T> content, PageMetadata page) {

    /** number is 0-based, like the page request parameter. */
    public record PageMetadata(int size, int number, long totalElements, int totalPages) {
    }

    public static <T> PageResponse<T> from(Page<T> page) {
        return new PageResponse<>(page.getContent(), new PageMetadata(
                page.getSize(), page.getNumber(), page.getTotalElements(), page.getTotalPages()));
    }
}
