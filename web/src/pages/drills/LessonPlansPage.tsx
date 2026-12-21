import { useState } from 'react';
import {
  Alert, IconButton, Link, MenuItem, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import type { LessonPlanStatus, LessonPlanSummary, Page } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import {
  ConfirmDialog, EmptyState, FilterPopover, PageHeader, Segmented, SquarePagination, StatusPill, TableCard, useDebounced, emptyOption } from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { CopyPlanDialog, DrillTabs, formatMinutes, usePlanOptions, useRefreshPlans } from './planShared';
import { Table } from '../../components/Table';

const PAGE_SIZE = 20;
type StatusTab = 'ALL' | LessonPlanStatus;
const NO_FILTERS = { centerId: '', batchId: '', from: '', to: '' };

export function LessonPlansPage() {
  const { orgId, access, centerLabel, fmtDate } = useOrg();
  const navigate = useNavigate();
  const options = usePlanOptions();
  const refresh = useRefreshPlans();
  const [tab, setTab] = useState<StatusTab>('ALL');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [draft, setDraft] = useState(NO_FILTERS);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [page, setPage] = useState(0);
  const [copying, setCopying] = useState<LessonPlanSummary | null>(null);
  const [deleting, setDeleting] = useState<LessonPlanSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const base = `/org/${orgId}/coaching-drills/lesson-plans`;

  const list = useQuery({
    queryKey: ['lesson-plans', orgId, tab, q, filters, page],
    queryFn: () => api.get<Page<LessonPlanSummary>>(`/orgs/${orgId}/lesson-plans`, {
      status: tab === 'ALL' ? undefined : tab, search: q || undefined,
      centerId: filters.centerId || undefined, batchId: filters.batchId || undefined,
      from: filters.from || undefined, to: filters.to || undefined, page, size: PAGE_SIZE,
    }),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/orgs/${orgId}/lesson-plans/${id}`),
    onSuccess: () => {
      setDeleting(null);
      // Deleting the only row of a later page would otherwise leave it empty.
      if (list.data?.items.length === 1 && page > 0) setPage(page - 1);
      refresh();
    },
    onError: (e) => { setError(errorMessage(e)); setDeleting(null); },
  });

  const classes = options.data?.classes ?? [];
  const draftClass = classes.find((c) => c.id === (access.centerId ?? draft.centerId));
  const filtered = Object.values(filters).some(Boolean);
  const canCreate = !!options.data?.canCreate;

  return (
    <>
      <PageHeader title="Coaching Drills" subtitle="Plan sessions out of your drills" />
      <DrillTabs value="plans" />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <TableCard
        toolbarLeft={(
          <Segmented<StatusTab> value={tab} onChange={(v) => { setTab(v); setPage(0); }}
            options={[{ value: 'ALL', label: 'All' }, { value: 'PUBLISHED', label: 'Published' }, { value: 'DRAFT', label: 'Draft' }]} />
        )}
        search={search}
        onSearch={(v) => { setSearch(v); setPage(0); }}
        onFilter={(e) => { setDraft(filters); setAnchor(e.currentTarget); }}
        filterActive={filtered}
        onAdd={canCreate ? () => navigate(`${base}/new`) : undefined}
        addLabel="New Lesson Plan"
        footer={<SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />}
      >
        {list.isLoading ? <Loading /> : list.isError ? <Alert severity="error" sx={{ m: 3 }}>{errorMessage(list.error)}</Alert>
          : !list.data?.items.length
            ? <EmptyState text={filtered || q || tab !== 'ALL' ? 'No lesson plans match.' : 'No lesson plans yet.'} icon={<EventNoteOutlinedIcon />} />
            : (
              <Table>
                <TableHead><TableRow>
                  <TableCell sx={{ pl: 4 }}>Plan</TableCell>
                  <TableCell>{centerLabel}</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell align="center">Drills</TableCell>
                  <TableCell>Total Time</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right" sx={{ pr: 4, width: 160 }}>Actions</TableCell>
                </TableRow></TableHead>
                <TableBody>
                  {list.data.items.map((p) => (
                    <TableRow key={p.id} hover>
                      <TableCell sx={{ pl: 4, maxWidth: 280 }}>
                        <Link component={RouterLink} to={`${base}/${p.id}`} underline="hover" sx={{ fontWeight: 600, wordBreak: 'break-word' }}>
                          {p.name}
                        </Link>
                        {p.createdBy && <Typography variant="caption" display="block" color="text.secondary">By {p.createdBy}</Typography>}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{p.className ?? 'Academy-wide'}</Typography>
                        {p.className && <Typography variant="caption" color="text.secondary">{p.batchName ?? 'All batches'}</Typography>}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDate(p.planDate)}</TableCell>
                      <TableCell align="center">{p.drills}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatMinutes(p.totalMinutes)}</TableCell>
                      <TableCell><StatusPill label={p.status === 'PUBLISHED' ? 'Published' : 'Draft'} tone={p.status === 'PUBLISHED' ? 'green' : 'orange'} /></TableCell>
                      <TableCell align="right" sx={{ pr: 4, whiteSpace: 'nowrap' }}>
                        {p.canChange && (
                          <Tooltip title="Edit">
                            <IconButton size="small" aria-label={`Edit ${p.name}`} component={RouterLink} to={`${base}/${p.id}/edit`} sx={{ color: BRAND.primary }}>
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {canCreate && (
                          <Tooltip title="Copy">
                            <IconButton size="small" aria-label={`Copy ${p.name}`} onClick={() => setCopying(p)} sx={{ ml: 1 }}>
                              <ContentCopyOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {p.canChange && (
                          <Tooltip title="Delete">
                            <IconButton size="small" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)} sx={{ color: BRAND.red, ml: 1 }}>
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
      </TableCard>

      <FilterPopover anchorEl={anchor} onClose={() => setAnchor(null)}
        onApply={() => { setFilters(draft); setPage(0); setAnchor(null); }}
        onClear={() => { setDraft(NO_FILTERS); setFilters(NO_FILTERS); setPage(0); setAnchor(null); }}>
        {!access.centerId && (
          <TextField select label={centerLabel} value={draft.centerId} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}
            onChange={(e) => setDraft({ ...draft, centerId: e.target.value, batchId: '' })}>
            <MenuItem value="">All</MenuItem>
            {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            {emptyOption(classes, `No ${centerLabel.toLowerCase()} set up yet`, options)}
          </TextField>
        )}
        <TextField select label="Batch" value={draft.batchId} disabled={!draftClass} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}
          onChange={(e) => setDraft({ ...draft, batchId: e.target.value })}>
          <MenuItem value="">All</MenuItem>
          {draftClass?.batches.map((b) => <MenuItem key={b.id} value={b.id}>{b.name}</MenuItem>)}
          {emptyOption(draftClass?.batches, `No batches in this ${centerLabel.toLowerCase()} yet`, options)}
        </TextField>
        <TextField label="From" type="date" value={draft.from} InputLabelProps={{ shrink: true }}
          onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
        <TextField label="To" type="date" value={draft.to} InputLabelProps={{ shrink: true }}
          onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
      </FilterPopover>

      {copying && options.data && <CopyPlanDialog source={copying} options={options.data} onClose={() => setCopying(null)} />}
      <ConfirmDialog open={!!deleting} title="Delete lesson plan" danger confirmLabel="Delete"
        text={`Delete the lesson plan "${deleting?.name}"?`}
        onClose={() => setDeleting(null)} onConfirm={() => deleting && remove.mutate(deleting.id)} />
    </>
  );
}
