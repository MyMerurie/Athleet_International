import { createContext, useContext, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { AccessLevel, AccessibleOrganization, AppModule, MyAccess } from '../api/types';
import { formatDate, formatDateTime } from './dates';

interface OrgState {
  orgId: string;
  access: MyAccess;
  can: (module: AppModule, level?: AccessLevel) => boolean;
  /** Head office: reaches every class. False for class and cluster roles, which are limited to their own classes. */
  allCenters: boolean;
  centerLabel: string;
  /** Dates and date-times in the academy's chosen format (Settings > Branding > Date format). Empty values become "-". */
  fmtDate: (value?: string | null) => string;
  fmtDateTime: (value?: string | null) => string;
}

const OrgContext = createContext<OrgState | null>(null);

const RANK: Record<AccessLevel, number> = { NONE: 0, VIEW: 1, MANAGE: 2 };

export function useMyAccess(orgId: string | undefined) {
  return useQuery({
    queryKey: ['my-access', orgId],
    queryFn: () => api.get<MyAccess>(`/organizations/${orgId}/my-access`),
    enabled: !!orgId,
  });
}

/** The academies the signed-in person can open. */
export function useOrganizations() {
  return useQuery({ queryKey: ['organizations'], queryFn: () => api.get<AccessibleOrganization[]>('/organizations') });
}

/** A primary organization with affiliates is a group: one of them, or the group view, has to be picked. */
export const isGroup = (o: AccessibleOrganization) => o.primary && !!o.affiliates?.length;

/** Whether there is more than one place to go, so choosing (and switching) means anything. */
export const hasChoice = (orgs: AccessibleOrganization[]) => orgs.length > 1 || orgs.some(isGroup);

export function OrgProvider({ access, children }: { access: MyAccess; children: ReactNode }) {
  const can = (module: AppModule, level: AccessLevel = 'VIEW') =>
    RANK[access.permissions[module] ?? 'NONE'] >= RANK[level];
  const fmt = access.organization.dateFormat;
  const fmtDate = (v?: string | null) => formatDate(v, fmt) || '-';
  const fmtDateTime = (v?: string | null) => formatDateTime(v, fmt) || '-';
  return (
    <OrgContext.Provider
      value={{ orgId: access.organization.id, access, can, allCenters: !access.centerIds, centerLabel: access.organization.centerLabel || 'Center', fmtDate, fmtDateTime }}
    >
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg() {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error('useOrg outside OrgProvider');
  return ctx;
}

export function useOrgIdParam() {
  return useParams<{ orgId: string }>().orgId;
}
