package com.compweb.support_portal.common;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    /** Name used by @SecurityRequirement on controllers that need a login. */
    public static final String BEARER_AUTH = "bearerAuth";

    @Bean
    public OpenAPI supportPortalOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Cloud Support Request Portal API")
                        .version("v1")
                        .description("Submit and manage cloud support tickets."))
                // Adds the "Authorize" button: paste the token from POST /api/auth/login
                .components(new Components().addSecuritySchemes(BEARER_AUTH, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")));
    }
}
