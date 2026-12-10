import { useState } from 'react';
import {
  Alert, Button, IconButton, Menu, MenuItem, TableBody, TableCell, TableHead, TableRow,
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../api/client';
import type { Center, CenterSummary, Page } from '../api/types';
import { useOrg } from '../org/OrgContext';
import {
  ConfirmDialog, CountPill, EmptyState, PageHeader, SquarePagination, StatusPill, TableCard, useDebounced,
} from '../components/common';
import { BatchDialog, BatchesDialog, ClassDialog } from './ClassDialogs';
import { Loading } from '../App';
import { BRAND } from '../theme';
import { Table } from '../components/Table';

const PAGE_SIZE = 10;

/** "Class" → "Classes", "Center" → "Centers". */
export function plural(label: string) {
  return /(s|x|z|ch|sh)$/i.test(label) ? `${label}es` : `${label}s`;
}

export function ClassesPage() {
  const { orgId, can, centerLabel, allCenters } = useOrg();
  const qc = useQueryClient();
  const manage = can('CENTER', 'MANAGE');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(0);
  const [menu, setMenu] = useState<{ el: HTMLElement; row: CenterSummary } | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; center?: Center }>({ open: false });
  const [addBatchFor, setAddBatchFor] = useState<string | null>(null);
  const [batchesFor, setBatchesFor] = useState<CenterSummary | null>(null);
  const [del, setDel] = useState<CenterSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['centers', orgId, q, page, PAGE_SIZE],
    queryFn: () => api.get<Page<CenterSummary>>(`/orgs/${orgId}/centers`, { search: q, page, size: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (c: CenterSummary) => api.del(`/orgs/${orgId}/centers/${c.id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['centers', orgId] });
      qc.invalidateQueries({ queryKey: ['center-options', orgId] });
      setDel(null);
    },
    onError: (e) => { setError(errorMessage(e)); setDel(null); },
  });

  async function act(action: string, row: CenterSummary) {
    setMenu(null);
    if (action === 'edit') {
      try { setDialog({ open: true, center: await api.get<Center>(`/orgs/${orgId}/centers/${row.id}`) }); }
      catch (e) { setError(errorMessage(e)); }
    }
    if (action === 'add-batch') setAddBatchFor(row.id);
    if (action === 'batches') setBatchesFor(row);
    if (action === 'delete') setDel(row);
  }

  const title = plural(centerLabel);
  return (
    <>
      <PageHeader title={title} subtitle={`Manage ${title.toLowerCase()}, batches and their capacity`} />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <TableCard
        search={search}
        onSearch={(v) => { setSearch(v); setPage(0); }}
        onAdd={manage && allCenters ? () => setDialog({ open: true }) : undefined}
        addLabel={`Add ${centerLabel}`}
        footer={<SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />}
      >
        {list.isLoading ? <Loading /> : !list.data?.items.length ? <EmptyState text={`No ${title.toLowerCase()} found.`} /> : (
          <Table>
            <TableHead><TableRow>
              <TableCell sx={{ pl: 4 }}>{title}</TableCell>
              <TableCell align="center">Status</TableCell>
              <TableCell>Location</TableCell>
              <TableCell align="center">Batches</TableCell>
              <TableCell align="center">Students</TableCell>
              <TableCell align="center">Capacity</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {list.data.items.map((c) => (
                <TableRow key={c.id} hover>
                  <TableCell sx={{ pl: 4 }}>{c.name}</TableCell>
                  <TableCell align="center">
                    <StatusPill label={c.status === 'ACTIVE' ? 'Active' : 'Inactive'} tone={c.status === 'ACTIVE' ? 'green' : 'grey'} />
                  </TableCell>
                  <TableCell>{[c.city, c.country].filter(Boolean).join(', ') || '-'}</TableCell>
                  <TableCell align="center">
                    <Button variant="outlined" endIcon={<ChevronRightIcon />} onClick={() => setBatchesFor(c)}
                      sx={{ color: BRAND.text, borderColor: '#D1D9E6', bgcolor: '#fff', minWidth: 112, '&:hover': { borderColor: BRAND.primary, bgcolor: '#fff' } }}>
                      {c.batches} {c.batches === 1 ? 'Batch' : 'Batches'}
                    </Button>
                  </TableCell>
                  <TableCell align="center"><CountPill value={c.students} color="pink" /></TableCell>
                  <TableCell align="center">{c.capacity}</TableCell>
                  <TableCell align="center">
                    <IconButton size="small" aria-label={`Actions for ${c.name}`} onClick={(e) => setMenu({ el: e.currentTarget, row: c })}>
                      <MoreVertIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>

      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => menu && act('batches', menu.row)}>View Batches</MenuItem>
        {manage && <MenuItem onClick={() => menu && act('add-batch', menu.row)}>Add Batch</MenuItem>}
        {manage && <MenuItem onClick={() => menu && act('edit', menu.row)}>Edit {centerLabel}</MenuItem>}
        {manage && allCenters && <MenuItem onClick={() => menu && act('delete', menu.row)} sx={{ color: 'error.main' }}>Delete {centerLabel}</MenuItem>}
      </Menu>

      <ClassDialog open={dialog.open} center={dialog.center} onClose={() => setDialog({ open: false })} />
      {addBatchFor && <BatchDialog open centerId={addBatchFor} onClose={() => setAddBatchFor(null)} />}
      <BatchesDialog center={batchesFor} onClose={() => setBatchesFor(null)} />
      <ConfirmDialog open={!!del} title={`Delete ${centerLabel}`} danger confirmLabel="Delete"
        text={`Delete "${del?.name}"? This cannot be undone.`} onClose={() => setDel(null)} onConfirm={() => del && remove.mutateAsync(del)} />
    </>
  );
}
