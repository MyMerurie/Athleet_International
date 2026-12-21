package com.athleet.app.health;

import com.athleet.core.storage.LocalFileStorage;
import com.athleet.core.storage.config.StorageProperties;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Health contributor "storage": DOWN when the local storage folder is missing or not writable. Providers without a
 * local folder ({@code none}, later S3) report UP; a call to S3 per probe would cost money and add latency.
 */
@Component("storage")
public class StorageHealthIndicator implements HealthIndicator {

    private final StorageProperties props;
    private final ObjectProvider<LocalFileStorage> local;

    public StorageHealthIndicator(StorageProperties props, ObjectProvider<LocalFileStorage> local) {
        this.props = props;
        this.local = local;
    }

    @Override
    public Health health() {
        LocalFileStorage storage = local.getIfAvailable();
        if (storage == null) {
            return Health.up().withDetail("provider", props.provider()).build();
        }
        Path root = storage.root();
        boolean ok = Files.isDirectory(root) && Files.isWritable(root);
        // The folder path is not reported: health details can be visible outside the server.
        return (ok ? Health.up() : Health.down()).withDetail("provider", props.provider()).build();
    }
}
