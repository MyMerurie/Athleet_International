import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TableBody, TableCell, TableHead,
  TableRow, Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { useMutation } from '@tanstack/react-query';
import { api, errorMessage, saveFile } from '../../api/client';
import type { ImportResult } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { Table } from '../../components/Table';

export function ScoreImportDialog({ open, path, assessedOn, onClose, onImported }: {
  open: boolean;
  /** The batch's import endpoint. */
  path: string;
  assessedOn: string;
  onClose: () => void;
  onImported: () => void;
}) {
  const { fmtDate } = useOrg();
  const [file, setFile] = useState<File | null>(null);
  const [checked, setChecked] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (open) { setFile(null); setChecked(null); setDone(null); setError(null); }
  }, [open]);

  const send = (dryRun: boolean) => {
    const form = new FormData();
    form.append('file', file!);
    return api.upload<ImportResult>(path, form, { dryRun, assessedOn });
  };
  const check = useMutation({
    mutationFn: () => send(true),
    onSuccess: (r) => { setChecked(r); setError(null); },
    onError: (e) => { setChecked(null); setError(errorMessage(e)); },
  });
  const run = useMutation({
    mutationFn: () => send(false),
    onSuccess: (r) => {
      setError(null);
      // The batch may have changed since the check; then the problems are listed and nothing was written.
      if (r.errors.length) { setChecked(r); return; }
      setDone(r);
      onImported();
    },
    onError: (e) => setError(errorMessage(e)),
  });
  const template = useMutation({
    mutationFn: () => api.download(`${path}/template`),
    onSuccess: (blob) => saveFile(blob, 'assessment-scores.csv'),
    onError: (e) => setError(errorMessage(e)),
  });

  const clean = !!checked && checked.errors.length === 0;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Import Scores</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <Typography variant="body2" color="text.secondary">
            1. Download the template. It lists this batch's students and the scores entered so far. Fill in the cells; a
            blank cell leaves a score as it is. Keep the Student ID column and save as UTF-8 CSV, at most 1 MB.
          </Typography>
          <Box>
            <Button startIcon={<DownloadIcon />} disabled={template.isPending} onClick={() => template.mutate()}>Download template</Button>
          </Box>
          <Typography variant="body2" color="text.secondary">
            2. Choose the file and check it. The scores are dated {fmtDate(assessedOn)} and saved as a draft.
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <input type="file" accept=".csv,text/csv" aria-label="CSV file"
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setChecked(null); setDone(null); setError(null); }} />
            <Button variant="outlined" disabled={!file || check.isPending || run.isPending} onClick={() => check.mutate()}>Check file</Button>
          </Stack>
          {clean && !done && <Alert severity="success">The file looks good and can be imported.</Alert>}
          {done && <Alert severity="success">Scores imported for {done.imported} student(s).</Alert>}
          {checked && checked.errors.length > 0 && (
            <>
              <Alert severity="error">
                {checked.errors.length}{checked.errorsTruncated ? '+' : ''} problem(s) found. Fix the file and check it again; nothing was imported.
              </Alert>
              <Box sx={{ maxHeight: 280, overflow: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Table size="small" stickyHeader phone="open">
                  <TableHead><TableRow><TableCell>Row</TableCell><TableCell>Column</TableCell><TableCell>Problem</TableCell></TableRow></TableHead>
                  <TableBody>
                    {checked.errors.map((e, i) => (
                      <TableRow key={i}><TableCell>{e.row}</TableCell><TableCell>{e.column}</TableCell><TableCell>{e.message}</TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{done ? 'Close' : 'Cancel'}</Button>
        {!done && <Button variant="contained" disabled={!clean || run.isPending} onClick={() => run.mutate()}>Import scores</Button>}
      </DialogActions>
    </Dialog>
  );
}
