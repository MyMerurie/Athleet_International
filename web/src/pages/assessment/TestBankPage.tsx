import { useState } from 'react';
import {
  Alert, Box, Button, IconButton, Link, Stack, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import type { AssessmentTestDetail, AssessmentTestSummary, Page, TestStatus } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import {
  ConfirmDialog, CountPill, EmptyState, PageHeader, Segmented, SquarePagination, StatusPill, TableCard, useDebounced,
} from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { TestDialog, useRefreshTestBank } from './dialogs';
import { Table } from '../../components/Table';

const PAGE_SIZE = 10;
type StatusTab = 'ALL' | TestStatus;

/** The test bank is shared by the whole academy, so only head-office users may change it. */
export function useCanEditTestBank() {
  const { can, allCenters } = useOrg();
  return can('ASSESSMENT', 'MANAGE') && allCenters;
}

export function TestBankPage() {
  const { orgId } = useOrg();
  const navigate = useNavigate();
  const refresh = useRefreshTestBank();
  const canEdit = useCanEditTestBank();
  const [tab, setTab] = useState<StatusTab>('ALL');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState<{ open: boolean; test?: AssessmentTestSummary }>({ open: false });
  const [del, setDel] = useState<AssessmentTestSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const base = `/org/${orgId}/assessment`;

  const list = useQuery({
    queryKey: ['assessment-tests', orgId, tab, q, page],
    queryFn: () => api.get<Page<AssessmentTestSummary>>(`/orgs/${orgId}/assessment/tests`, {
      status: tab === 'ALL' ? undefined : tab, search: q, page, size: PAGE_SIZE,
    }),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (t: AssessmentTestSummary) => api.del(`/orgs/${orgId}/assessment/tests/${t.id}`),
    onSuccess: () => { refresh(); setDel(null); setPage(0); },
    onError: (e) => { setError(errorMessage(e)); setDel(null); },
  });
  const sample = useMutation({
    mutationFn: () => api.post<AssessmentTestDetail>(`/orgs/${orgId}/assessment/tests/sample`),
    onSuccess: (t) => { refresh(); navigate(`${base}/tests/${t.id}`); },
    onError: (e) => setError(errorMessage(e)),
  });

  const unfiltered = tab === 'ALL' && !q;
  return (
    <>
      <Button component={RouterLink} to={base} startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>Assessment</Button>
      <PageHeader title="Test Bank" subtitle="Create your tests and group them into a test bank" />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <TableCard
        toolbarLeft={(
          <Segmented<StatusTab> value={tab} onChange={(v) => { setTab(v); setPage(0); }}
            options={[{ value: 'ALL', label: 'All' }, { value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} />
        )}
        search={search}
        onSearch={(v) => { setSearch(v); setPage(0); }}
        onAdd={canEdit ? () => setDialog({ open: true }) : undefined}
        addLabel="Add Test"
        footer={<SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />}
      >
        {list.isLoading ? <Loading /> : list.isError ? <Alert severity="error" sx={{ m: 3 }}>{errorMessage(list.error)}</Alert>
          : !list.data?.items.length ? (
            <Box sx={{ pb: 2 }}>
              <EmptyState text={unfiltered ? 'No tests yet.' : 'No tests match.'} icon={<FactCheckOutlinedIcon />} />
              {canEdit && unfiltered && (
                <Stack alignItems="center" spacing={1} sx={{ pb: 3, px: 2, textAlign: 'center' }}>
                  <Button variant="outlined" disabled={sample.isPending} onClick={() => sample.mutate()}>Add sample test</Button>
                  <Typography variant="body2" color="text.secondary">
                    Adds a Health-Related Fitness Test with 10 parameters that you can edit.
                  </Typography>
                </Stack>
              )}
            </Box>
          ) : (
            <Table>
              <TableHead><TableRow>
                <TableCell sx={{ pl: 4 }}>Test</TableCell>
                <TableCell align="center">Parameters</TableCell>
                <TableCell align="center">Status</TableCell>
                {canEdit && <TableCell align="center" sx={{ width: 140 }}>Actions</TableCell>}
              </TableRow></TableHead>
              <TableBody>
                {list.data.items.map((t) => (
                  <TableRow key={t.id} hover>
                    <TableCell sx={{ pl: 4 }}>
                      <Link component={RouterLink} to={`${base}/tests/${t.id}`} underline="hover" fontWeight={500}>{t.name}</Link>
                      {t.description && (
                        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520 }}>{t.description}</Typography>
                      )}
                    </TableCell>
                    <TableCell align="center">
                      <CountPill value={t.parameterCount} color="orange" onClick={() => navigate(`${base}/tests/${t.id}`)} />
                    </TableCell>
                    <TableCell align="center">
                      <StatusPill label={t.status === 'ACTIVE' ? 'Active' : 'Inactive'} tone={t.status === 'ACTIVE' ? 'green' : 'grey'} />
                    </TableCell>
                    {canEdit && (
                      <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title="Edit">
                          <IconButton size="small" aria-label={`Edit ${t.name}`} onClick={() => setDialog({ open: true, test: t })}
                            sx={{ color: BRAND.primary }}>
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" aria-label={`Delete ${t.name}`} onClick={() => setDel(t)} sx={{ color: BRAND.red, ml: 1 }}>
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
      </TableCard>
      <TestDialog open={dialog.open} test={dialog.test} onClose={() => setDialog({ open: false })}
        onSaved={dialog.test ? undefined : (t) => navigate(`${base}/tests/${t.id}`)} />
      <ConfirmDialog open={!!del} title="Delete test" danger confirmLabel="Delete"
        text={`Delete the test "${del?.name}" and its ${del?.parameterCount ?? 0} parameter(s)?`}
        onClose={() => setDel(null)} onConfirm={() => del && remove.mutateAsync(del)} />
    </>
  );
}
