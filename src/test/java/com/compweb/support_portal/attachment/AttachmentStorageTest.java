package com.compweb.support_portal.attachment;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.util.unit.DataSize;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertTrue;

class AttachmentStorageTest {

    @TempDir
    Path folder;

    private AttachmentStorage storageIn(Path dir) {
        return new AttachmentStorage(new AttachmentProperties(dir.toString(), 5, DataSize.ofMegabytes(10)));
    }

    @Test
    void loadsAStoredFile() throws Exception {
        Path uploads = Files.createDirectory(folder.resolve("uploads"));
        Files.writeString(uploads.resolve("abc.png"), "png");

        assertTrue(storageIn(uploads).load("abc.png").isPresent());
    }

    @Test
    void missingFileIsEmpty() throws Exception {
        Path uploads = Files.createDirectory(folder.resolve("uploads"));

        assertTrue(storageIn(uploads).load("gone.png").isEmpty());
    }

    @Test
    void neverReadsOutsideTheStorageFolder() throws Exception {
        Path uploads = Files.createDirectory(folder.resolve("uploads"));
        Files.writeString(folder.resolve("secret.txt"), "not an attachment");

        assertTrue(storageIn(uploads).load("../secret.txt").isEmpty());
    }
}
