package com.athleet.academy.competition.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

/** A result a student can get in one sport, e.g. 1st or Participation, and the points it is worth. */
@Entity
@Table(name = "competition_rank")
public class CompetitionRank extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(nullable = false, updatable = false)
    private String sport;

    @Column(nullable = false)
    private String label;

    @Column(nullable = false)
    private int points;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    protected CompetitionRank() {
    }

    public CompetitionRank(UUID organizationId, String sport, String label, int points, int sortOrder) {
        this.organizationId = organizationId;
        this.sport = sport;
        this.sortOrder = sortOrder;
        update(label, points);
    }

    public void update(String label, int points) {
        this.label = label;
        this.points = points;
    }

    public void moveTo(int sortOrder) {
        this.sortOrder = sortOrder;
    }

    public UUID getOrganizationId() { return organizationId; }
    public String getSport() { return sport; }
    public String getLabel() { return label; }
    public int getPoints() { return points; }
    public int getSortOrder() { return sortOrder; }
}
