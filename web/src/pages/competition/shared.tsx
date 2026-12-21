import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IconButton, Tooltip } from '@mui/material';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { api } from '../../api/client';
import type { CompetitionMaster, RatingSetup, StudentCompetitions, StudentRatings } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { BRAND } from '../../theme';

export const MAX_STARS = 5;
export const MAX_POINTS = 1000;

/** The browser's calendar day as yyyy-mm-dd, for date inputs. */
export const todayIso = () => new Date().toLocaleDateString('en-CA');

export function useCompetitionMaster() {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ['competition-master', orgId],
    queryFn: () => api.get<CompetitionMaster>(`/orgs/${orgId}/competition-master`),
  });
}

export function useRatingSetup() {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ['rating-setup', orgId],
    queryFn: () => api.get<RatingSetup>(`/orgs/${orgId}/rating-categories`),
  });
}

export function useStudentCompetitions(studentId: string) {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ['students', orgId, 'competitions', studentId],
    queryFn: () => api.get<StudentCompetitions>(`/orgs/${orgId}/students/${studentId}/competitions`),
  });
}

export function useStudentRatings(studentId: string) {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ['students', orgId, 'ratings', studentId],
    queryFn: () => api.get<StudentRatings>(`/orgs/${orgId}/students/${studentId}/ratings`),
  });
}

/** Refreshes a student's records and the counts the settings screens show. */
export function useRefreshRecords() {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['students', orgId, 'competitions'] });
    qc.invalidateQueries({ queryKey: ['students', orgId, 'ratings'] });
    qc.invalidateQueries({ queryKey: ['competition-master', orgId] });
    qc.invalidateQueries({ queryKey: ['rating-setup', orgId] });
  };
}

/** Up / down / edit / delete for a row of an ordered settings list. */
export function RowActions({ name, index, count, busy, onMove, onEdit, onDelete }: {
  name: string; index: number; count: number; busy: boolean;
  onMove: (to: number) => void; onEdit: () => void; onDelete: () => void;
}) {
  return (
    <>
      <IconButton size="small" aria-label={`Move ${name} up`} disabled={busy || index === 0} onClick={() => onMove(index - 1)}>
        <ArrowUpwardIcon fontSize="small" />
      </IconButton>
      <IconButton size="small" aria-label={`Move ${name} down`} disabled={busy || index === count - 1} onClick={() => onMove(index + 1)}>
        <ArrowDownwardIcon fontSize="small" />
      </IconButton>
      <Tooltip title="Edit">
        <IconButton size="small" aria-label={`Edit ${name}`} onClick={onEdit} sx={{ color: BRAND.primary }}>
          <EditOutlinedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Tooltip title="Delete">
        <IconButton size="small" aria-label={`Delete ${name}`} onClick={onDelete} sx={{ color: BRAND.red }}>
          <DeleteOutlineIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </>
  );
}

export function moved<T>(list: T[], from: number, to: number) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
