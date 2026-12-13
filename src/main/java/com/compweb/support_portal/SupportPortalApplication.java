package com.compweb.support_portal;

import com.compweb.support_portal.config.ProductionSettingsCheck;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@ConfigurationPropertiesScan      // finds @ConfigurationProperties records
@EnableScheduling                 // runs the email relay (OutboxRelay)
public class SupportPortalApplication {

	public static void main(String[] args) {
		SpringApplication application = new SpringApplication(SupportPortalApplication.class);
		application.addListeners(new ProductionSettingsCheck());
		application.run(args);
	}

}
