import { useState } from 'react';
import {
  Alert, IconButton, Link, MenuItem, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import type { AssessmentSummary, NamedItem, Page } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import {
  ConfirmDialog, EmptyState, FilterPopover, Segmented, SquarePagination, StatusPill, TableCard, useDebounced, emptyOption } from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { AssessmentDialog, useRefreshAssessments } from './AssessmentDialog';
import { Table } from '../../components/Table';

const PAGE_SIZE = 10;
type ProgressTab = 'ALL' | 'OPEN' | 'COMPLETED';

export function AssessmentList() {
  const { orgId, access, can, centerLabel, fmtDate } = useOrg();
  const navigate = useNavigate();
  const refresh = useRefreshAssessments();
  const manage = can('ASSESSMENT', 'MANAGE');
  const [tab, setTab] = useState<ProgressTab>('ALL');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(0);
  const [centerId, setCenterId] = useState('');
  const [draftCenter, setDraftCenter] = useState('');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; id?: string }>({ open: false });
  const [del, setDel] = useState<AssessmentSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const base = `/org/${orgId}/assessment`;

  const list = useQuery({
    queryKey: ['assessments', orgId, tab, q, centerId, page],
    queryFn: () => api.get<Page<AssessmentSummary>>(`/orgs/${orgId}/assessments`, {
      progress: tab, search: q, centerId, page, size: PAGE_SIZE,
    }),
    placeholderData: keepPreviousData,
  });
  const centers = useQuery({
    queryKey: ['center-options', orgId],
    queryFn: () => api.get<NamedItem[]>(`/orgs/${orgId}/centers/options`),
    enabled: !access.centerId,
  });
  const remove = useMutation({
    mutationFn: (a: AssessmentSummary) => api.del(`/orgs/${orgId}/assessments/${a.id}`),
    onSuccess: () => { refresh(); setDel(null); setPage(0); },
    onError: (e) => { setError(errorMessage(e)); setDel(null); },
  });

  const unfiltered = tab === 'ALL' && !q && !centerId;
  const anyEditable = list.data?.items.some((a) => a.canEdit);
  return (
    <>
      <Typography component="h2" sx={{ fontSize: 20, fontWeight: 700, color: '#111', mt: 4, mb: 2 }}>Assessments</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <TableCard
        toolbarLeft={(
          <Segmented<ProgressTab> value={tab} onChange={(v) => { setTab(v); setPage(0); }}
            options={[{ value: 'ALL', label: 'All' }, { value: 'OPEN', label: 'In progress' }, { value: 'COMPLETED', label: 'Completed' }]} />
        )}
        search={search}
        onSearch={(v) => { setSearch(v); setPage(0); }}
        onFilter={centers.data?.length ? (e) => { setDraftCenter(centerId); setAnchor(e.currentTarget); } : undefined}
        filterActive={!!centerId}
        onAdd={manage ? () => setDialog({ open: true }) : undefined}
        addLabel="New Assessment"
        footer={<SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />}
      >
        {list.isLoading ? <Loading /> : list.isError ? <Alert severity="error" sx={{ m: 3 }}>{errorMessage(list.error)}</Alert>
          : !list.data?.items.length ? (
            <EmptyState text={unfiltered ? 'No assessments yet.' : 'No assessments match.'} icon={<EventNoteOutlinedIcon />} />
          ) : (
            <Table>
              <TableHead><TableRow>
                <TableCell sx={{ pl: 4 }}>Assessment</TableCell>
                <TableCell>Dates</TableCell>
                <TableCell align="center">Batches completed</TableCell>
                <TableCell align="center">Players assessed</TableCell>
                <TableCell align="center">Status</TableCell>
                {anyEditable && <TableCell align="center" sx={{ width: 130 }}>Actions</TableCell>}
              </TableRow></TableHead>
              <TableBody>
                {list.data.items.map((a) => {
                  const done = a.batches > 0 && a.batchesCompleted === a.batches;
                  return (
                    <TableRow key={a.id} hover>
                      <TableCell sx={{ pl: 4 }}>
                        <Link component={RouterLink} to={`${base}/${a.id}`} underline="hover" fontWeight={500}>{a.name}</Link>
                        <Typography variant="body2" color="text.secondary">{a.tests.join(', ')}</Typography>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDate(a.startDate)} – {fmtDate(a.endDate)}</TableCell>
                      <TableCell align="center">{a.batchesCompleted} / {a.batches}</TableCell>
                      <TableCell align="center">{a.studentsAssessed} / {a.students}</TableCell>
                      <TableCell align="center">
                        <StatusPill label={done ? 'Completed' : 'In progress'} tone={done ? 'green' : 'blue'} />
                      </TableCell>
                      {anyEditable && (
                        <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                          {a.canEdit && (
                            <>
                              <Tooltip title="Edit">
                                <IconButton size="small" aria-label={`Edit ${a.name}`} sx={{ color: BRAND.primary }}
                                  onClick={() => setDialog({ open: true, id: a.id })}>
                                  <EditOutlinedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Delete">
                                <IconButton size="small" aria-label={`Delete ${a.name}`} onClick={() => setDel(a)}
                                  sx={{ color: BRAND.red, ml: 1 }}>
                                  <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
      </TableCard>
      <FilterPopover anchorEl={anchor} onClose={() => setAnchor(null)}
        onApply={() => { setCenterId(draftCenter); setPage(0); setAnchor(null); }}
        onClear={() => { setCenterId(''); setDraftCenter(''); setPage(0); setAnchor(null); }}>
        <TextField select label={centerLabel} value={draftCenter} onChange={(e) => setDraftCenter(e.target.value)}>
          <MenuItem value="">All</MenuItem>
          {centers.data?.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          {emptyOption(centers.data, `No ${centerLabel.toLowerCase()} set up yet`, centers)}
        </TextField>
      </FilterPopover>
      <AssessmentDialog open={dialog.open} assessmentId={dialog.id} onClose={() => setDialog({ open: false })}
        onSaved={dialog.id ? undefined : (a) => navigate(`${base}/${a.id}`)} />
      <ConfirmDialog open={!!del} title="Delete assessment" danger confirmLabel="Delete"
        text={`Delete the assessment "${del?.name}"? Only an assessment without scores can be deleted.`}
        onClose={() => setDel(null)} onConfirm={() => del && remove.mutateAsync(del).catch(() => {})} />
    </>
  );
}
