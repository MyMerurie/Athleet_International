import { useState } from 'react';
import {
  Alert, Box, Button, IconButton, Stack, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import type { AssessmentParameter, AssessmentTestDetail } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { ConfirmDialog, EmptyState, HeaderButton, PageHeader, StatusPill, TableCard, TypeChip } from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { ParameterDialog, TestDialog, useRefreshTestBank } from './dialogs';
import { useCanEditTestBank } from './TestBankPage';
import { Table } from '../../components/Table';

export function TestDetailPage() {
  const { orgId } = useOrg();
  const { testId = '' } = useParams();
  const refresh = useRefreshTestBank();
  const canEdit = useCanEditTestBank();
  const [area, setArea] = useState('');
  const [dialog, setDialog] = useState<{ open: boolean; parameter?: AssessmentParameter }>({ open: false });
  const [editTest, setEditTest] = useState(false);
  const [del, setDel] = useState<AssessmentParameter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = `/orgs/${orgId}/assessment/tests/${testId}`;

  const test = useQuery({
    queryKey: ['assessment-test', orgId, testId],
    queryFn: () => api.get<AssessmentTestDetail>(url),
  });
  const remove = useMutation({
    mutationFn: (p: AssessmentParameter) => api.del(`${url}/parameters/${p.id}`),
    onSuccess: () => { refresh(); setDel(null); },
    onError: (e) => { setError(errorMessage(e)); setDel(null); },
  });
  const reorder = useMutation({
    mutationFn: (parameterIds: string[]) => api.put<AssessmentTestDetail>(`${url}/parameters/order`, { parameterIds }),
    onSuccess: () => refresh(),
    onError: (e) => { setError(errorMessage(e)); refresh(); },
  });

  const back = (
    <Button component={RouterLink} to={`/org/${orgId}/assessment/tests`} startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
      Test Bank
    </Button>
  );
  if (test.isLoading) return <Loading />;
  if (!test.data) return <>{back}<Alert severity="error">{errorMessage(test.error)}</Alert></>;

  const all = test.data.parameters;
  const filter = area.trim().toLowerCase();
  const shown = filter ? all.filter((p) => p.area.toLowerCase().includes(filter)) : all;
  // Order covers the whole test, so it can only be changed while every parameter is showing.
  const sortable = canEdit && !filter && all.length > 1;

  const move = (index: number, by: -1 | 1) => {
    const ids = all.map((p) => p.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    reorder.mutate(ids);
  };

  return (
    <>
      {back}
      <PageHeader title={test.data.name} subtitle={test.data.description || 'Parameters measured by this test'}
        actions={(
          <>
            <StatusPill label={test.data.status === 'ACTIVE' ? 'Active' : 'Inactive'}
              tone={test.data.status === 'ACTIVE' ? 'green' : 'grey'} />
            {canEdit && <HeaderButton icon={<EditOutlinedIcon />} onClick={() => setEditTest(true)}>Edit Test</HeaderButton>}
          </>
        )} />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <TableCard
        toolbarLeft={(
          <TextField label="Area" placeholder="All Areas" value={area} onChange={(e) => setArea(e.target.value)}
            sx={{ width: 240 }} InputLabelProps={{ shrink: true }} inputProps={{ maxLength: 60 }} />
        )}
        onAdd={canEdit ? () => setDialog({ open: true }) : undefined}
        addLabel="Add Parameter"
        footer={(
          <Typography variant="body2" color="text.secondary" sx={{ px: 3, py: 2.5 }}>
            {filter ? `${shown.length} of ${all.length}` : all.length} parameter(s)
          </Typography>
        )}
      >
        {!shown.length ? (
          <EmptyState icon={<FactCheckOutlinedIcon />}
            text={all.length ? 'No parameters match this area.' : 'This test has no parameters yet.'} />
        ) : (
          <Table>
            <TableHead><TableRow>
              <TableCell sx={{ pl: 4 }}>Name</TableCell>
              <TableCell>Area</TableCell>
              <TableCell>Description</TableCell>
              <TableCell>Measured As</TableCell>
              <TableCell align="center">Comments are</TableCell>
              {canEdit && <TableCell align="center" sx={{ width: 180 }}>Actions</TableCell>}
            </TableRow></TableHead>
            <TableBody>
              {shown.map((p, i) => (
                <TableRow key={p.id} hover>
                  <TableCell sx={{ pl: 4, fontWeight: 500 }}>{p.name}</TableCell>
                  <TableCell>{p.area}</TableCell>
                  <TableCell sx={{ color: 'text.secondary', maxWidth: 260 }}>{p.description || '-'}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <TypeChip label={p.scoreType === 'NUMERIC' ? 'Numeric' : 'Dropdown'} tone={p.scoreType === 'NUMERIC' ? 'blue' : 'orange'} />
                      <Box>
                        <Typography variant="body2">{p.unit || '-'}</Typography>
                        {p.scoreType === 'DROPDOWN' && (
                          <Typography variant="caption" color="text.secondary">{p.options.join(', ')}</Typography>
                        )}
                      </Box>
                    </Stack>
                  </TableCell>
                  <TableCell align="center">{p.commentRule === 'MANDATORY' ? 'Mandatory' : 'Optional'}</TableCell>
                  {canEdit && (
                    <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                      {sortable && (
                        <>
                          <IconButton size="small" aria-label={`Move ${p.name} up`} disabled={i === 0 || reorder.isPending}
                            onClick={() => move(i, -1)}>
                            <ArrowUpwardIcon fontSize="small" />
                          </IconButton>
                          <IconButton size="small" aria-label={`Move ${p.name} down`} disabled={i === shown.length - 1 || reorder.isPending}
                            onClick={() => move(i, 1)}>
                            <ArrowDownwardIcon fontSize="small" />
                          </IconButton>
                        </>
                      )}
                      <Tooltip title="Edit">
                        <IconButton size="small" aria-label={`Edit ${p.name}`} onClick={() => setDialog({ open: true, parameter: p })}
                          sx={{ color: BRAND.primary, ml: 1 }}>
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" aria-label={`Delete ${p.name}`} onClick={() => setDel(p)} sx={{ color: BRAND.red, ml: 1 }}>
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
      <ParameterDialog open={dialog.open} testId={testId} parameter={dialog.parameter} onClose={() => setDialog({ open: false })} />
      <TestDialog open={editTest} test={test.data} onClose={() => setEditTest(false)} />
      <ConfirmDialog open={!!del} title="Delete parameter" danger confirmLabel="Delete" text={`Delete the parameter "${del?.name}"?`}
        onClose={() => setDel(null)} onConfirm={() => del && remove.mutateAsync(del)} />
    </>
  );
}
