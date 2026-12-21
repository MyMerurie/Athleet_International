package com.athleet.core.iam.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

import java.util.Collection;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/**
 * A user's staff assignment in one organization: role, the center for CENTER-type roles, and the assigned centers for
 * CLUSTER-type roles.
 */
@Entity
@Table(name = "membership")
public class Membership extends BaseEntity {

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "role_id", nullable = false)
    private UUID roleId;

    @Column(name = "center_id")
    private UUID centerId;

    /** The centers a CLUSTER-type role works at; empty for other role types. */
    @ElementCollection
    @CollectionTable(name = "membership_center", joinColumns = @JoinColumn(name = "membership_id"))
    @Column(name = "center_id", nullable = false)
    private Set<UUID> clusterCenterIds = new HashSet<>();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MembershipStatus status = MembershipStatus.ACTIVE;

    protected Membership() {
    }

    public Membership(UUID userId, UUID organizationId, UUID roleId, UUID centerId) {
        this.userId = userId;
        this.organizationId = organizationId;
        this.roleId = roleId;
        this.centerId = centerId;
    }

    public UUID getUserId() { return userId; }
    public UUID getOrganizationId() { return organizationId; }
    public UUID getRoleId() { return roleId; }
    public void setRoleId(UUID roleId) { this.roleId = roleId; }
    public UUID getCenterId() { return centerId; }
    public void setCenterId(UUID centerId) { this.centerId = centerId; }
    public Set<UUID> getClusterCenterIds() { return Set.copyOf(clusterCenterIds); }
    public void setClusterCenterIds(Collection<UUID> ids) {
        clusterCenterIds.clear();
        if (ids != null) clusterCenterIds.addAll(ids);
    }
    public MembershipStatus getStatus() { return status; }
    public void setStatus(MembershipStatus status) { this.status = status; }
}
