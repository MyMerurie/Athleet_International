import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { ActivityCategory, CategoryScope } from '../../api/types';
import { useOrg } from '../../org/OrgContext';

/** Mirrors the API's limits. */
export const MAX_LEVELS = 4;
export const MAX_PICTURES = 6;

/** Drills are shared by the whole academy, so only head-office users may change them. */
export function useCanEditDrills() {
  const { can, allCenters } = useOrg();
  return can('COACHING_DRILLS', 'MANAGE') && allCenters;
}

export function useCanEditCategories() {
  const { can, allCenters } = useOrg();
  return can('SETTINGS', 'MANAGE') && allCenters;
}

export function useScopeLabels(): Record<CategoryScope, string> {
  const { centerLabel } = useOrg();
  return { STAFF: 'Staff', CENTER: centerLabel, ACADEMY: 'Academy' };
}

/** The whole category tree, in reading order. */
export function useCategories() {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ['activity-categories', orgId],
    queryFn: () => api.get<ActivityCategory[]>(`/orgs/${orgId}/activity-categories`),
  });
}

/** Forgets cached drills and categories, so lists and counts are read again. */
export function useRefreshDrills() {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['activity-categories', orgId] });
    qc.invalidateQueries({ queryKey: ['drills', orgId] });
    qc.invalidateQueries({ queryKey: ['drill', orgId] });
  };
}

/** The category and everything above it. */
function lineage(all: ActivityCategory[], id: string) {
  const byId = new Map(all.map((c) => [c.id, c]));
  const out: ActivityCategory[] = [];
  for (let c = byId.get(id); c; c = c.parentId ? byId.get(c.parentId) : undefined) out.push(c);
  return out;
}

/** A category under an inactive one takes no new drills. */
export function isUsable(all: ActivityCategory[], id: string) {
  return lineage(all, id).every((c) => c.active);
}

export function isSameOrBelow(all: ActivityCategory[], id: string, ancestorId: string) {
  return lineage(all, id).some((c) => c.id === ancestorId);
}

/** Drills in the category and its sub-categories, which is what choosing it shows. */
export function drillsBelow(all: ActivityCategory[], id: string) {
  return all.reduce((n, c) => (isSameOrBelow(all, c.id, id) ? n + c.drills : n), 0);
}
