package com.athleet.academy.competition.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.UUID;

/** One competition result of one student, kept with the academy that recorded it. */
@Entity
@Table(name = "student_competition")
public class StudentCompetition extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "student_id", nullable = false, updatable = false)
    private UUID studentId;

    @Column(nullable = false)
    private String name;

    @Column(name = "level_id", nullable = false)
    private UUID levelId;

    @Column(name = "rank_id", nullable = false)
    private UUID rankId;

    @Column(name = "competition_date", nullable = false)
    private LocalDate competitionDate;

    private String venue;
    private String notes;

    @Column(name = "created_by_user_id", nullable = false, updatable = false)
    private UUID createdByUserId;

    protected StudentCompetition() {
    }

    public StudentCompetition(UUID organizationId, UUID studentId, UUID createdByUserId) {
        this.organizationId = organizationId;
        this.studentId = studentId;
        this.createdByUserId = createdByUserId;
    }

    public void update(String name, UUID levelId, UUID rankId, LocalDate competitionDate, String venue, String notes) {
        this.name = name;
        this.levelId = levelId;
        this.rankId = rankId;
        this.competitionDate = competitionDate;
        this.venue = venue;
        this.notes = notes;
    }

    public UUID getOrganizationId() { return organizationId; }
    public UUID getStudentId() { return studentId; }
    public String getName() { return name; }
    public UUID getLevelId() { return levelId; }
    public UUID getRankId() { return rankId; }
    public LocalDate getCompetitionDate() { return competitionDate; }
    public String getVenue() { return venue; }
    public String getNotes() { return notes; }
    public UUID getCreatedByUserId() { return createdByUserId; }
}
