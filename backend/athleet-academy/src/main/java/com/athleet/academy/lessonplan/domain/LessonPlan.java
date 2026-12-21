package com.athleet.academy.lessonplan.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import org.hibernate.annotations.BatchSize;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * A session planned out of drills. Without a class it is academy-wide; with one it belongs to that class, and may be
 * for one of its batches.
 */
@Entity
@Table(name = "lesson_plan")
public class LessonPlan extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "center_id")
    private UUID centerId;

    @Column(name = "batch_id")
    private UUID batchId;

    @Column(nullable = false)
    private String name;

    @Column(name = "plan_date")
    private LocalDate planDate;

    private String objective;

    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private LessonPlanStatus status = LessonPlanStatus.DRAFT;

    @Column(name = "created_by_user_id", nullable = false, updatable = false)
    private UUID createdByUserId;

    /** Batched so a page of plans loads its drills in one query. */
    @ElementCollection
    @CollectionTable(name = "lesson_plan_item", joinColumns = @JoinColumn(name = "plan_id"))
    @OrderColumn(name = "sort_order")
    @BatchSize(size = 100)
    private List<LessonPlanItem> items = new ArrayList<>();

    protected LessonPlan() {
    }

    public LessonPlan(UUID organizationId, UUID createdByUserId) {
        this.organizationId = organizationId;
        this.createdByUserId = createdByUserId;
    }

    public void update(UUID centerId, UUID batchId, String name, LocalDate planDate, String objective, String notes,
                       LessonPlanStatus status) {
        this.centerId = centerId;
        this.batchId = batchId;
        this.name = name;
        this.planDate = planDate;
        this.objective = objective;
        this.notes = notes;
        this.status = status;
    }

    public void replaceItems(List<LessonPlanItem> next) {
        if (!items.equals(next)) {
            items.clear();
            items.addAll(next);
        }
    }

    public int totalMinutes() {
        return items.stream().mapToInt(LessonPlanItem::getDurationMinutes).sum();
    }

    public UUID getOrganizationId() { return organizationId; }
    public UUID getCenterId() { return centerId; }
    public UUID getBatchId() { return batchId; }
    public String getName() { return name; }
    public LocalDate getPlanDate() { return planDate; }
    public String getObjective() { return objective; }
    public String getNotes() { return notes; }
    public LessonPlanStatus getStatus() { return status; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public List<LessonPlanItem> getItems() { return items; }
}
