package com.athleet.core.iam.service;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * The centers a query may touch, ready to bind as {@code (:allCenters = true or x.centerId in :centerIds)}.
 * {@code ids} is never empty (an empty set becomes one id that matches nothing), so {@code in :centerIds} is always
 * valid SQL.
 */
public record CenterScope(boolean all, List<UUID> ids) {

    /** Matches no real center. */
    public static final UUID NONE = new UUID(0L, 0L);

    public static CenterScope everyCenter() {
        return new CenterScope(true, List.of(NONE));
    }

    public static CenterScope only(Collection<UUID> centers) {
        return new CenterScope(false, centers.isEmpty() ? List.of(NONE) : List.copyOf(centers));
    }

    public static CenterScope one(UUID center) {
        return new CenterScope(false, List.of(center));
    }

    public boolean contains(UUID centerId) {
        return all || ids.contains(centerId);
    }
}
