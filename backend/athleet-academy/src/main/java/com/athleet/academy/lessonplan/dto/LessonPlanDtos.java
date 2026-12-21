package com.athleet.academy.lessonplan.dto;

import com.athleet.academy.drill.domain.DrillStatus;
import com.athleet.academy.lessonplan.domain.LessonPlanStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class LessonPlanDtos {

    public static final int MAX_ITEMS = 30;

    private LessonPlanDtos() {
    }

    /** @param id the id of an item the plan already has, so that it keeps it; leave out for a new item */
    public record ItemRequest(
            UUID id,
            @NotNull UUID drillId,
            @NotNull @Min(1) @Max(480) Integer minutes,
            @Size(max = 500) String notes) {
    }

    /** @param centerId leave out for an academy-wide plan (head office); class roles always write for their own class */
    public record PlanRequest(
            @NotBlank @Size(max = 120) String name,
            UUID centerId,
            UUID batchId,
            LocalDate planDate,
            @Size(max = 1000) String objective,
            @Size(max = 2000) String notes,
            @NotNull LessonPlanStatus status,
            @NotNull @Size(max = MAX_ITEMS) List<@NotNull @Valid ItemRequest> items) {
    }

    /** Where the copy goes. It starts as a draft; {@code name} defaults to the original's with "(copy)". */
    public record CopyRequest(
            @Size(max = 120) String name,
            UUID centerId,
            UUID batchId,
            LocalDate planDate) {
    }

    /** @param itemIds every item of the plan, in the new order */
    public record OrderRequest(@NotNull @Size(max = MAX_ITEMS) List<@NotNull UUID> itemIds) {
    }

    public record PlanSummary(UUID id, String name, UUID centerId, String className, UUID batchId, String batchName,
                              LocalDate planDate, LessonPlanStatus status, int drills, int totalMinutes,
                              String createdBy, boolean canChange) {
    }

    /** @param coverUrl a short-lived signed link to the drill's first picture */
    public record PlanItem(UUID id, UUID drillId, String drill, String category, DrillStatus drillStatus,
                           String coverUrl, String objective, String setup, String instructions, String coachingPoints,
                           int minutes, String notes) {
    }

    public record PlanDetail(UUID id, String name, UUID centerId, String className, UUID batchId, String batchName,
                             LocalDate planDate, String objective, String notes, LessonPlanStatus status,
                             int totalMinutes, String createdBy, List<PlanItem> items, boolean canChange,
                             boolean canCopy, Instant updatedAt) {
    }

    public record BatchOption(UUID id, String name) {
    }

    public record ClassOption(UUID id, String name, List<BatchOption> batches) {
    }

    /** @param canCreate may write plans at all; @param academyWide may leave a plan without a class */
    public record PlanOptions(List<ClassOption> classes, boolean canCreate, boolean academyWide) {
    }
}
