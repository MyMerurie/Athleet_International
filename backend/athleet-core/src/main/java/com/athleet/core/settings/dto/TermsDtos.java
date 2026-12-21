package com.athleet.core.settings.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class TermsDtos {

    private TermsDtos() {
    }

    /** Plain text or Markdown: anything that opens an HTML tag, closing tag or comment is refused. */
    private static final String NO_HTML = "(?s)^(?!.*<[A-Za-z!/]).*$";

    /** @param version the draft's version as loaded, or null when starting a new draft */
    public record DraftRequest(
            @NotBlank @Size(max = 20000) @Pattern(regexp = NO_HTML, message = "must be plain text or Markdown, without HTML") String body,
            Long version) {
    }

    public record PublishRequest(@NotNull Long version) {
    }

    public record AcceptRequest(@NotNull UUID versionId) {
    }

    public record Draft(String body, Long version, Instant updatedAt) {
    }

    public record VersionSummary(UUID id, int versionNo, Instant publishedAt, String publishedBy, long accepted) {
    }

    /** @param versions published versions, newest (the one in force) first */
    public record Overview(Draft draft, List<VersionSummary> versions) {
    }

    public record Version(UUID id, int versionNo, String body, Instant publishedAt) {
    }

    /** The version in force, and when the caller accepted it (null if not yet). */
    public record Current(UUID id, int versionNo, String body, Instant publishedAt, Instant acceptedAt) {
    }

    public record Acceptance(String name, String email, Instant acceptedAt) {
    }
}
