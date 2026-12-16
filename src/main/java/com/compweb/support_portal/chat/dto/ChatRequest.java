package com.compweb.support_portal.chat.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record ChatRequest(@NotEmpty @Size(max = 100) List<@Valid ChatTurn> messages) {
}
