package com.compweb.support_portal.common;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI supportPortalOpenApi() {
        return new OpenAPI().info(new Info()
                .title("Cloud Support Request Portal API")
                .version("v1")
                .description("Submit and manage cloud support tickets."));
    }
}
