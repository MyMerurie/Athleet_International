package com.athleet.academy.competition.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

/** A level of competition in one sport, e.g. District or National. */
@Entity
@Table(name = "competition_level")
public class CompetitionLevel extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(nullable = false, updatable = false)
    private String sport;

    @Column(nullable = false)
    private String name;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    protected CompetitionLevel() {
    }

    public CompetitionLevel(UUID organizationId, String sport, String name, int sortOrder) {
        this.organizationId = organizationId;
        this.sport = sport;
        this.name = name;
        this.sortOrder = sortOrder;
    }

    public void rename(String name) {
        this.name = name;
    }

    public void moveTo(int sortOrder) {
        this.sortOrder = sortOrder;
    }

    public UUID getOrganizationId() { return organizationId; }
    public String getSport() { return sport; }
    public String getName() { return name; }
    public int getSortOrder() { return sortOrder; }
}
