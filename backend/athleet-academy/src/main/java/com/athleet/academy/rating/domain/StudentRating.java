package com.athleet.academy.rating.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.UUID;

/** One rating of one student in one category. Never changed: a new rating takes its place and this one stays as history. */
@Entity
@Table(name = "student_rating")
public class StudentRating extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "student_id", nullable = false, updatable = false)
    private UUID studentId;

    @Column(name = "category_id", nullable = false, updatable = false)
    private UUID categoryId;

    @Column(nullable = false, updatable = false)
    private int stars;

    @Column(updatable = false)
    private String comment;

    @Column(name = "rated_on", nullable = false, updatable = false)
    private LocalDate ratedOn;

    @Column(name = "rated_by_user_id", nullable = false, updatable = false)
    private UUID ratedByUserId;

    protected StudentRating() {
    }

    public StudentRating(UUID organizationId, UUID studentId, UUID categoryId, int stars, String comment,
                         LocalDate ratedOn, UUID ratedByUserId) {
        this.organizationId = organizationId;
        this.studentId = studentId;
        this.categoryId = categoryId;
        this.stars = stars;
        this.comment = comment;
        this.ratedOn = ratedOn;
        this.ratedByUserId = ratedByUserId;
    }

    public UUID getCategoryId() { return categoryId; }
    public int getStars() { return stars; }
    public String getComment() { return comment; }
    public LocalDate getRatedOn() { return ratedOn; }
    public UUID getRatedByUserId() { return ratedByUserId; }
}
