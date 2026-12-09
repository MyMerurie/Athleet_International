package com.athleet.core.iam.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public final class PlatformAdminDtos {

    private PlatformAdminDtos() {
    }

    /** Whether the bootstrap account may be dissolved now, and if not, what has to happen first. */
    public record DissolveStatus(boolean canDissolve, List<String> blockers) {
    }

    public record PlatformAdminResponse(UUID id, String firstName, String lastName, String email,
                                        boolean invitePending, boolean you) {
    }

    /** Makes someone a platform admin: a new person is invited by email, an existing user is promoted. */
    public record InviteRequest(
            @NotBlank @Size(max = 60) @Pattern(regexp = "^[\\p{L} .'-]+$", message = "contains invalid characters") String firstName,
            @Size(max = 60) @Pattern(regexp = "^[\\p{L} .'-]*$", message = "contains invalid characters") String lastName,
            @NotBlank @Email @Size(max = 254) String email) {
    }

    /** The account's own password, asked again because the action cannot be undone. */
    public record DissolveRequest(@NotBlank @Size(max = 200) String password) {
    }
}
