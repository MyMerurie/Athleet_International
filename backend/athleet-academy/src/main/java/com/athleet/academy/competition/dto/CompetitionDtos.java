package com.athleet.academy.competition.dto;

import com.athleet.academy.center.dto.CenterDtos;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class CompetitionDtos {

    /** Per academy, for levels and for ranks. */
    public static final int MAX_MASTERS = 200;

    private CompetitionDtos() {
    }

    public record LevelCreateRequest(
            @NotBlank @Size(max = 60) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String sport,
            @NotBlank @Size(max = 60) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String name) {
    }

    /** The sport of a level never changes: results depend on it. */
    public record LevelUpdateRequest(
            @NotBlank @Size(max = 60) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String name) {
    }

    public record RankCreateRequest(
            @NotBlank @Size(max = 60) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String sport,
            @NotBlank @Size(max = 60) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String label,
            @NotNull @Min(0) @Max(1000) Integer points) {
    }

    public record RankUpdateRequest(
            @NotBlank @Size(max = 60) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String label,
            @NotNull @Min(0) @Max(1000) Integer points) {
    }

    /** @param ids every level (or rank) of the sport, in the new order */
    public record OrderRequest(
            @NotBlank @Size(max = 60) String sport,
            @NotNull @Size(max = MAX_MASTERS) List<@NotNull UUID> ids) {
    }

    public record Level(UUID id, String sport, String name, long results) {
    }

    public record Rank(UUID id, String sport, String label, int points, long results) {
    }

    /** @param sports sports already in the master, then the academy's and its classes' sports */
    public record Master(List<String> sports, List<Level> levels, List<Rank> ranks, boolean canChange) {
    }

    public record ResultRequest(
            @NotBlank @Size(max = 120) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String name,
            @NotNull UUID levelId,
            @NotNull UUID rankId,
            @NotNull LocalDate date,
            @Size(max = 120) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String venue,
            @Size(max = 1000) String notes) {
    }

    public record Result(UUID id, String name, String sport, UUID levelId, String level, UUID rankId, String rank,
                         int points, LocalDate date, String venue, String notes, String recordedBy) {
    }

    public record StudentResults(List<Result> items, int totalPoints) {
    }
}
