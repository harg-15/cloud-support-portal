package com.compweb.support_portal.attachment;

import org.springframework.core.io.PathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class AttachmentStorage {

    // "Magic numbers": the first bytes of every real PNG / JPEG file
    private static final byte[] PNG_SIGNATURE = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
    private static final byte[] JPEG_SIGNATURE = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};

    private final AttachmentProperties props;
    private final Path root;

    public AttachmentStorage(AttachmentProperties props) {
        this.props = props;
        this.root = Paths.get(props.storageDir()).toAbsolutePath().normalize();
    }

    /** Checks count, total size and real file type. Throws before anything is saved. */
    public List<CheckedFile> validate(List<MultipartFile> files) {
        if (files == null) {
            return List.of();
        }
        List<MultipartFile> nonEmpty = files.stream().filter(f -> !f.isEmpty()).toList();

        if (nonEmpty.size() > props.maxFiles()) {
            throw new AttachmentException(HttpStatus.BAD_REQUEST,
                    "Maximum %d files allowed".formatted(props.maxFiles()));
        }
        long totalBytes = nonEmpty.stream().mapToLong(MultipartFile::getSize).sum();
        if (totalBytes > props.maxTotalSize().toBytes()) {
            throw new AttachmentException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "Attachments exceed %d MB in total".formatted(props.maxTotalSize().toMegabytes()));
        }
        return nonEmpty.stream().map(this::detectType).toList();
    }

    /** Saves the file under a random name and returns that name. */
    public String store(CheckedFile checked) {
        String storedName = UUID.randomUUID() + checked.extension();
        Path target = root.resolve(storedName).normalize();
        if (!target.startsWith(root)) {                       // defense in depth
            throw new IllegalStateException("Invalid storage path");
        }
        try {
            Files.createDirectories(root);
            try (InputStream in = checked.file().getInputStream()) {
                Files.copy(in, target);
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Could not store attachment", e);
        }
        return storedName;
    }

    /**
     * Opens a stored file for reading, or returns empty if it isn't on disk any more.
     * The stored name comes from our database, but the path is still checked to stay inside the storage folder.
     */
    public Optional<Resource> load(String storedName) {
        Path file = root.resolve(storedName).normalize();
        if (!file.startsWith(root) || !Files.isRegularFile(file)) {
            return Optional.empty();
        }
        return Optional.of(new PathResource(file));
    }

    public void deleteQuietly(String storedName) {
        try {
            Files.deleteIfExists(root.resolve(storedName));
        } catch (IOException ignored) {
            // best effort cleanup; nothing else we can do here
        }
    }

    /** The customer's file name, without any path parts, max 255 characters. */
    public static String safeOriginalName(MultipartFile file) {
        String name = StringUtils.getFilename(file.getOriginalFilename());
        if (name == null || name.isBlank()) {
            name = "file";
        }
        return name.length() > 255 ? name.substring(0, 255) : name;
    }

    private CheckedFile detectType(MultipartFile file) {
        byte[] head = new byte[8];
        int read;
        try (InputStream in = file.getInputStream()) {
            read = in.readNBytes(head, 0, head.length);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not read attachment", e);
        }
        if (read >= 8 && Arrays.equals(head, 0, 8, PNG_SIGNATURE, 0, 8)) {
            return new CheckedFile(file, "image/png", ".png");
        }
        if (read >= 3 && Arrays.equals(head, 0, 3, JPEG_SIGNATURE, 0, 3)) {
            return new CheckedFile(file, "image/jpeg", ".jpg");
        }
        throw new AttachmentException(HttpStatus.BAD_REQUEST,
                "Only PNG and JPG images are allowed: " + safeOriginalName(file));
    }
}
