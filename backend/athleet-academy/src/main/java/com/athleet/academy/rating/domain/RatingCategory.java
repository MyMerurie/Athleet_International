package com.athleet.academy.rating.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

/** Something students are rated on, e.g. Technique or Attitude. */
@Entity
@Table(name = "rating_category")
public class RatingCategory extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private boolean active;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    protected RatingCategory() {
    }

    public RatingCategory(UUID organizationId, String name, boolean active, int sortOrder) {
        this.organizationId = organizationId;
        this.sortOrder = sortOrder;
        update(name, active);
    }

    public void update(String name, boolean active) {
        this.name = name;
        this.active = active;
    }

    public void moveTo(int sortOrder) {
        this.sortOrder = sortOrder;
    }

    public UUID getOrganizationId() { return organizationId; }
    public String getName() { return name; }
    public boolean isActive() { return active; }
    public int getSortOrder() { return sortOrder; }
}
