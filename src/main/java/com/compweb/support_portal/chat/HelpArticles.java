package com.compweb.support_portal.chat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Comparator;
import java.util.stream.Collectors;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

/**
 * The help articles the assistant answers from (src/main/resources/chat/articles), read once at
 * startup. They are short enough to give the model all of them with every question, which is
 * simpler and more predictable than searching them; with many more articles, a search step
 * (retrieval) would pick the relevant ones instead.
 */
@Component
public class HelpArticles {

    private final String text;

    public HelpArticles() {
        try {
            Resource[] files = new PathMatchingResourcePatternResolver().getResources("classpath:chat/articles/*.md");
            this.text = Arrays.stream(files)
                    .sorted(Comparator.comparing(Resource::getFilename))
                    .map(HelpArticles::read)
                    .collect(Collectors.joining("\n\n"));
        } catch (IOException ex) {
            throw new UncheckedIOException("Can't read the help articles", ex);
        }
        if (text.isBlank()) {
            throw new IllegalStateException("No help articles in classpath:chat/articles/");
        }
    }

    public String text() {
        return text;
    }

    private static String read(Resource file) {
        try {
            return file.getContentAsString(StandardCharsets.UTF_8).strip();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }
}
