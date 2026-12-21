package com.athleet.academy.lessonplan.web;

import com.athleet.academy.lessonplan.domain.LessonPlanStatus;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.CopyRequest;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.OrderRequest;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.PlanDetail;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.PlanOptions;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.PlanRequest;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.PlanSummary;
import com.athleet.academy.lessonplan.service.LessonPlanService;
import com.athleet.core.common.paging.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@Validated
@RequestMapping("/api/v1/orgs/{orgId}/lesson-plans")
@Tag(name = "Lesson plans")
public class LessonPlanController {

    private final LessonPlanService plans;

    public LessonPlanController(LessonPlanService plans) {
        this.plans = plans;
    }

    @Operation(summary = "Lesson plans in the caller's scope, newest date first and undated ones last")
    @GetMapping
    public PageResponse<PlanSummary> list(
            @PathVariable UUID orgId,
            @RequestParam(required = false) UUID centerId,
            @RequestParam(required = false) UUID batchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) LessonPlanStatus status,
            @RequestParam(required = false) @Size(max = 100) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return plans.list(orgId, centerId, batchId, from, to, status, search, page, size);
    }

    @Operation(summary = "Classes and batches in scope, and what the caller may create")
    @GetMapping("/options")
    public PlanOptions options(@PathVariable UUID orgId) {
        return plans.options(orgId);
    }

    @Operation(summary = "One plan with everything its drills say, for viewing and printing")
    @GetMapping("/{planId}")
    public PlanDetail get(@PathVariable UUID orgId, @PathVariable UUID planId) {
        return plans.get(orgId, planId);
    }

    @Operation(summary = "Create a plan")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDetail create(@PathVariable UUID orgId, @Valid @RequestBody PlanRequest request) {
        return plans.create(orgId, request);
    }

    @Operation(summary = "Change a plan")
    @PutMapping("/{planId}")
    public PlanDetail update(@PathVariable UUID orgId, @PathVariable UUID planId,
                             @Valid @RequestBody PlanRequest request) {
        return plans.update(orgId, planId, request);
    }

    @Operation(summary = "Put the plan's drills in a new order")
    @PutMapping("/{planId}/items/order")
    public PlanDetail reorder(@PathVariable UUID orgId, @PathVariable UUID planId,
                              @Valid @RequestBody OrderRequest request) {
        return plans.reorder(orgId, planId, request.itemIds());
    }

    @Operation(summary = "Copy a plan as a new draft")
    @PostMapping("/{planId}/copy")
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDetail copy(@PathVariable UUID orgId, @PathVariable UUID planId,
                           @Valid @RequestBody CopyRequest request) {
        return plans.copy(orgId, planId, request);
    }

    @Operation(summary = "Delete a plan")
    @DeleteMapping("/{planId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID orgId, @PathVariable UUID planId) {
        plans.delete(orgId, planId);
    }
}
