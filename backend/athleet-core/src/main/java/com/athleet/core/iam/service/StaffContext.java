package com.athleet.core.iam.service;

import com.athleet.core.iam.domain.RoleType;

import java.util.Set;
import java.util.UUID;

/**
 * The caller's own staff assignment in one organization (no inheritance from a parent organization).
 *
 * @param centerIds null for head-office roles; the one center of a CENTER role, or the assigned centers of a
 *                  CLUSTER role
 */
public record StaffContext(UUID userId, UUID organizationId, RoleType roleType, Set<UUID> centerIds) {

    public StaffContext {
        centerIds = centerIds == null ? null : Set.copyOf(centerIds);
    }

    /** Whether the person works only at certain centers. */
    public boolean centerBound() {
        return centerIds != null;
    }

    public boolean worksAt(UUID centerId) {
        return centerIds == null || (centerId != null && centerIds.contains(centerId));
    }

    /** The single center of a person who works at exactly one; null otherwise. */
    public UUID onlyCenter() {
        return centerIds != null && centerIds.size() == 1 ? centerIds.iterator().next() : null;
    }
}
