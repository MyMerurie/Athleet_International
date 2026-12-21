package com.athleet.academy.rating.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

/** The academy's wording for a number of stars. */
@Entity
@Table(name = "rating_label")
public class RatingLabel extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(nullable = false, updatable = false)
    private int stars;

    @Column(nullable = false)
    private String label;

    protected RatingLabel() {
    }

    public RatingLabel(UUID organizationId, int stars, String label) {
        this.organizationId = organizationId;
        this.stars = stars;
        this.label = label;
    }

    public void reword(String label) {
        this.label = label;
    }

    public int getStars() { return stars; }
    public String getLabel() { return label; }
}
