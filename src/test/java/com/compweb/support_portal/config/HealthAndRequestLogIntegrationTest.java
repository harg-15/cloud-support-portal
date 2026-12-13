package com.compweb.support_portal.config;

import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.compweb.support_portal.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class HealthAndRequestLogIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void healthNeedsNoLoginAndSaysOnlyUpOrDown() throws Exception {
        mockMvc.perform(get("/actuator/health/readiness"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.components").doesNotExist());
        mockMvc.perform(get("/actuator/health/liveness")).andExpect(status().isOk());
    }

    @Test
    void otherActuatorEndpointsAreNotThere() throws Exception {
        mockMvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/beans")).andExpect(status().isUnauthorized());
    }

    @Test
    void everyApiResponseCarriesARequestId() throws Exception {
        mockMvc.perform(get("/api/admin/tickets"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string(RequestLogFilter.HEADER, matchesPattern("[0-9a-f-]{36}")));
    }

    @Test
    void keepsAPlainIdFromTheProxyButNotAnythingElse() throws Exception {
        mockMvc.perform(get("/api/admin/tickets").header(RequestLogFilter.HEADER, "nginx-0a1b2c3d4e5f"))
                .andExpect(header().string(RequestLogFilter.HEADER, "nginx-0a1b2c3d4e5f"));
        mockMvc.perform(get("/api/admin/tickets").header(RequestLogFilter.HEADER, "bad\nid injected into logs"))
                .andExpect(header().string(RequestLogFilter.HEADER, matchesPattern("[0-9a-f-]{36}")));
    }
}
