package com.athleet.academy.assessment.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import org.hibernate.annotations.BatchSize;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/** One run of one or more tests over a set of batches, between two dates. */
@Entity
@Table(name = "assessment")
public class Assessment extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    /** The class whose staff created it, or null for an academy-wide assessment created by head office. */
    @Column(name = "center_id", updatable = false)
    private UUID centerId;

    @Column(nullable = false)
    private String name;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AssessmentFrequency frequency;

    @Column(name = "show_on_home", nullable = false)
    private boolean showOnHome;

    @Column(name = "created_by_user_id", nullable = false, updatable = false)
    private UUID createdByUserId;

    @ElementCollection
    @CollectionTable(name = "assessment_test_link", joinColumns = @JoinColumn(name = "assessment_id"))
    @Column(name = "test_id")
    @BatchSize(size = 100)
    private Set<UUID> testIds = new HashSet<>();

    @ElementCollection
    @CollectionTable(name = "assessment_staff", joinColumns = @JoinColumn(name = "assessment_id"))
    @Column(name = "user_id")
    @BatchSize(size = 100)
    private Set<UUID> staffUserIds = new HashSet<>();

    protected Assessment() {
    }

    public Assessment(UUID organizationId, UUID centerId, UUID createdByUserId) {
        this.organizationId = organizationId;
        this.centerId = centerId;
        this.createdByUserId = createdByUserId;
    }

    public void update(String name, LocalDate startDate, LocalDate endDate, AssessmentFrequency frequency,
                       Set<UUID> newTestIds, Set<UUID> newStaffUserIds) {
        this.name = name;
        this.startDate = startDate;
        this.endDate = endDate;
        this.frequency = frequency;
        testIds.retainAll(newTestIds);
        testIds.addAll(newTestIds);
        staffUserIds.retainAll(newStaffUserIds);
        staffUserIds.addAll(newStaffUserIds);
    }

    /** Whether this assessment's leaderboard is shown on the home page (the dashboard's Performance tab). */
    public void setShowOnHome(boolean showOnHome) {
        this.showOnHome = showOnHome;
    }

    public boolean covers(LocalDate date) {
        return !date.isBefore(startDate) && !date.isAfter(endDate);
    }

    public UUID getOrganizationId() { return organizationId; }
    public UUID getCenterId() { return centerId; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public String getName() { return name; }
    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public AssessmentFrequency getFrequency() { return frequency; }
    public boolean isShowOnHome() { return showOnHome; }
    public Set<UUID> getTestIds() { return testIds; }
    public Set<UUID> getStaffUserIds() { return staffUserIds; }
}
