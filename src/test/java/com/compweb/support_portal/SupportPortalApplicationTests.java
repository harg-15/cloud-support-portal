package com.compweb.support_portal;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class SupportPortalApplicationTests {

    @Test
    void contextLoads() {
    }
}
