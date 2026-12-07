package com.compweb.support_portal.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * A small thread pool just for sending emails, so a slow SMTP server can only ever tie up
 * these few threads and never the threads that serve HTTP requests.
 */
@Configuration
@EnableAsync   // makes @Async methods run on a pool instead of the caller's thread
public class MailAsyncConfig {

    /** Name used in @Async("mailExecutor") to pick this pool. */
    public static final String MAIL_EXECUTOR = "mailExecutor";

    private static final Logger log = LoggerFactory.getLogger(MailAsyncConfig.class);

    @Bean(MAIL_EXECUTOR)
    public ThreadPoolTaskExecutor mailExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(4);
        // Bounded, so a long SMTP outage can't pile up tasks until memory runs out.
        // Extra threads (up to max) only start once the queue is full.
        executor.setQueueCapacity(500);
        executor.setThreadNamePrefix("mail-");
        // On shutdown, finish the emails already queued (up to 30 s) instead of dropping them
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(30);
        // When pool and queue are both full, drop the email and say so. The default policy throws,
        // and that exception would reach the request that created the ticket, after it was saved.
        executor.setRejectedExecutionHandler((task, pool) ->
                log.error("Mail queue is full ({} waiting); an email was not sent", pool.getQueue().size()));
        return executor;
    }
}
