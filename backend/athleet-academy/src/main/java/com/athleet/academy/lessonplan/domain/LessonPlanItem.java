package com.athleet.academy.lessonplan.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.Objects;
import java.util.UUID;

/** One drill of a plan: how long it runs and anything particular to this session. */
@Embeddable
public class LessonPlanItem {

    /** Stays with the item while it is reordered. */
    @Column(name = "item_id", nullable = false)
    private UUID itemId;

    @Column(name = "drill_id", nullable = false)
    private UUID drillId;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    private String notes;

    protected LessonPlanItem() {
    }

    public LessonPlanItem(UUID itemId, UUID drillId, int durationMinutes, String notes) {
        this.itemId = itemId;
        this.drillId = drillId;
        this.durationMinutes = durationMinutes;
        this.notes = notes;
    }

    /** The same drill, time and notes as a new item, for a copied plan. */
    public LessonPlanItem duplicate() {
        return new LessonPlanItem(UUID.randomUUID(), drillId, durationMinutes, notes);
    }

    public UUID getItemId() { return itemId; }
    public UUID getDrillId() { return drillId; }
    public int getDurationMinutes() { return durationMinutes; }
    public String getNotes() { return notes; }

    @Override
    public boolean equals(Object o) {
        return o instanceof LessonPlanItem other && durationMinutes == other.durationMinutes
                && Objects.equals(itemId, other.itemId) && Objects.equals(drillId, other.drillId)
                && Objects.equals(notes, other.notes);
    }

    @Override
    public int hashCode() {
        return Objects.hash(itemId, drillId, durationMinutes, notes);
    }
}
