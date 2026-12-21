import { useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import SportsOutlinedIcon from '@mui/icons-material/SportsOutlined';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, errorMessage } from '../../api/client';
import type { DrillSummary, Page } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { EmptyState, SearchBox, SquarePagination, useDebounced, emptyOption } from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { useCategories } from './shared';

const PAGE_SIZE = 6;

/** Picks active drills for a plan. It stays open so several can be added in one visit. */
export function DrillPickerDialog({ chosen, full, onAdd, onClose }: {
  chosen: string[]; full: boolean; onAdd: (drill: DrillSummary) => void; onClose: () => void;
}) {
  const { orgId } = useOrg();
  const categories = useCategories();
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(0);

  const list = useQuery({
    queryKey: ['drills', orgId, 'picker', category, q, page],
    queryFn: () => api.get<Page<DrillSummary>>(`/orgs/${orgId}/coaching-drills`, {
      status: 'ACTIVE', categoryId: category || undefined, search: q || undefined, page, size: PAGE_SIZE,
    }),
    placeholderData: keepPreviousData,
  });

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add Drills</DialogTitle>
      <DialogContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ pt: 1, pb: 2 }}>
          <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(0); }} placeholder="Search drills" />
          <TextField select label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(0); }}
            SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
            <MenuItem value="">All categories</MenuItem>
            {(categories.data ?? []).map((c) => (
              <MenuItem key={c.id} value={c.id} sx={{ pl: 2 + (c.level - 1) * 2 }}>{c.name}</MenuItem>
            ))}
            {emptyOption(categories.data, 'No categories yet. Add them under Settings → Activity Categories.', categories)}
          </TextField>
        </Stack>
        {full && <Alert severity="info" sx={{ mb: 2 }}>The plan has reached its limit of drills.</Alert>}
        {list.isLoading ? <Loading /> : list.isError ? <Alert severity="error">{errorMessage(list.error)}</Alert>
          : !list.data?.items.length ? <EmptyState text="No active drills match." icon={<SportsOutlinedIcon />} />
            : list.data.items.map((d) => {
              const times = chosen.filter((id) => id === d.id).length;
              return (
                <Stack key={d.id} direction="row" spacing={2} alignItems="center" sx={{ py: 1.25, borderBottom: `1px solid ${BRAND.border}` }}>
                  <Box sx={{ width: 64, height: 44, borderRadius: 1, overflow: 'hidden', bgcolor: alpha(BRAND.primary, 0.06), display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                    {d.coverUrl
                      ? <Box component="img" src={d.coverUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <SportsOutlinedIcon sx={{ color: alpha(BRAND.primary, 0.45) }} />}
                  </Box>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, wordBreak: 'break-word' }}>{d.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {d.category ?? 'No category'}{times ? ` · in the plan${times > 1 ? ` ×${times}` : ''}` : ''}
                    </Typography>
                  </Box>
                  <Button variant={times ? 'text' : 'outlined'} size="small" startIcon={<AddIcon />} disabled={full}
                    aria-label={`Add ${d.name}`} onClick={() => onAdd(d)}>
                    Add
                  </Button>
                </Stack>
              );
            })}
        {(list.data?.total ?? 0) > PAGE_SIZE && (
          <SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={onClose}>Done</Button>
      </DialogActions>
    </Dialog>
  );
}
