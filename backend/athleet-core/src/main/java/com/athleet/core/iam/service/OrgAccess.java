package com.athleet.core.iam.service;

import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * What the current user may do in one organization.
 *
 * @param centerIds null when the user reaches every center (head office); otherwise the only centers the user may
 *                  touch: one for a CENTER-type role, the assigned set (possibly empty) for a CLUSTER-type role. Every
 *                  query must be limited to them, via {@link #scope()} or {@link #scope(UUID)}.
 */
public record OrgAccess(UUID organizationId, UUID userId, Map<AppModule, AccessLevel> permissions, Set<UUID> centerIds) {

    public OrgAccess {
        centerIds = centerIds == null ? null : Set.copyOf(centerIds);
    }

    public boolean allCenters() {
        return centerIds == null;
    }

    public boolean can(AppModule module, AccessLevel level) {
        return permissions.getOrDefault(module, AccessLevel.NONE).allows(level);
    }

    public boolean inScope(UUID centerId) {
        return centerIds == null || (centerId != null && centerIds.contains(centerId));
    }

    /** Throws 404 when a center-restricted user touches another center's data. */
    public void requireCenter(UUID otherCenterId) {
        if (!inScope(otherCenterId)) {
            throw new NotFoundException("Not found.");
        }
    }

    /**
     * The one center this user is fixed to (a CENTER role, or a CLUSTER role with a single center), else null. Use it
     * only for defaults such as pre-filling a class; never as a query filter (null would mean "every center").
     */
    public UUID fixedCenter() {
        return centerIds != null && centerIds.size() == 1 ? centerIds.iterator().next() : null;
    }

    /** Every center the user may see. */
    public CenterScope scope() {
        return centerIds == null ? CenterScope.everyCenter() : CenterScope.only(centerIds);
    }

    /**
     * The user's scope narrowed to a requested center filter: that center alone (404 when out of scope), or the whole
     * scope when no filter is given.
     */
    public CenterScope scope(UUID requestedCenterId) {
        if (requestedCenterId == null) {
            return scope();
        }
        requireCenter(requestedCenterId);
        return CenterScope.one(requestedCenterId);
    }
}
