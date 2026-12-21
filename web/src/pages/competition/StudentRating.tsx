import { useState } from 'react';
import {
  Alert, Box, Button, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Rating as Stars, Stack,
  TextField, Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import { useMutation } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type { CategoryRatings, Rating, StudentRatings } from '../../api/types';
import { ConfirmDialog, EmptyState, Panel, SectionCard, TypeChip } from '../../components/common';
import { Loading } from '../../App';
import { useOrg } from '../../org/OrgContext';
import { BRAND } from '../../theme';
import { MAX_STARS, todayIso, useRefreshRecords, useStudentRatings } from './shared';

const labelFor = (labels: string[], stars: number) => labels[Math.round(stars) - 1] ?? '';

function RateForm({ studentId, data, onClose }: { studentId: string; data: StudentRatings; onClose: () => void }) {
  const { orgId } = useOrg();
  const refresh = useRefreshRecords();
  const categories = data.categories.filter((c) => c.active);
  const [ratedOn, setRatedOn] = useState(todayIso());
  const [values, setValues] = useState<Record<string, { stars: number; comment: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const of = (id: string) => values[id] ?? { stars: 0, comment: '' };
  const set = (id: string, change: Partial<{ stars: number; comment: string }>) => setValues({ ...values, [id]: { ...of(id), ...change } });
  const chosen = categories.filter((c) => of(c.categoryId).stars > 0);
  const commentOnly = categories.some((c) => !of(c.categoryId).stars && of(c.categoryId).comment.trim());
  const save = useMutation({
    mutationFn: () => api.post(`/orgs/${orgId}/students/${studentId}/ratings`, {
      ratedOn,
      ratings: chosen.map((c) => ({
        categoryId: c.categoryId, stars: of(c.categoryId).stars, comment: of(c.categoryId).comment.trim() || undefined,
      })),
    }),
    onSuccess: () => { refresh(); onClose(); },
    onError: (e) => setError(Object.values(fieldErrors(e)).join(', ') || errorMessage(e)),
  });
  return (
    <>
      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {!categories.length ? (
            <Alert severity="info">Add rating categories first, in Settings → Student Rating Categories.</Alert>
          ) : (
            <>
              <TextField label="Rated On" type="date" value={ratedOn} onChange={(e) => setRatedOn(e.target.value)}
                InputLabelProps={{ shrink: true }} inputProps={{ max: todayIso() }} sx={{ maxWidth: 220 }} />
              {categories.map((c) => {
                const v = of(c.categoryId);
                return (
                  <Box key={c.categoryId} sx={{ borderTop: `1px solid ${BRAND.border}`, pt: 2 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap spacing={1}>
                      <Typography sx={{ fontWeight: 700, wordBreak: 'break-word' }}>{c.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {c.current ? `Now ${c.current.stars} of ${MAX_STARS}` : 'Not rated yet'}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ my: 1 }}>
                      <Stars name={`rating-${c.categoryId}`} max={MAX_STARS} value={v.stars || null} size="large"
                        getLabelText={(n) => `${c.name}: ${n} of ${MAX_STARS}`}
                        onChange={(_, n) => set(c.categoryId, { stars: n ?? 0 })} />
                      <Typography sx={{ fontSize: 14, color: BRAND.primary }}>{v.stars ? labelFor(data.labels, v.stars) : ''}</Typography>
                    </Stack>
                    <TextField label="Comment" value={v.comment} onChange={(e) => set(c.categoryId, { comment: e.target.value })}
                      inputProps={{ maxLength: 500, 'aria-label': `Comment for ${c.name}` }} multiline
                      error={!v.stars && !!v.comment.trim()} helperText={!v.stars && v.comment.trim() ? 'Choose stars to save this comment' : undefined} />
                  </Box>
                );
              })}
              <Typography variant="caption" color="text.secondary">Categories left without stars are not changed.</Typography>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={save.isPending || !chosen.length || commentOnly || !ratedOn} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </>
  );
}

function RateBody({ studentId, onClose }: { studentId: string; onClose: () => void }) {
  const ratings = useStudentRatings(studentId);
  if (ratings.data) return <RateForm studentId={studentId} data={ratings.data} onClose={onClose} />;
  return (
    <>
      <DialogContent>{ratings.isError ? <Alert severity="error">{errorMessage(ratings.error)}</Alert> : <Loading />}</DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button></DialogActions>
    </>
  );
}

/** Mount it only while open, so each opening starts empty. */
export function RateStudentDialog({ student, onClose }: { student: { id: string; name: string }; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Rate Student · {student.name}</DialogTitle>
      <RateBody studentId={student.id} onClose={onClose} />
    </Dialog>
  );
}

function RatingLine({ rating, labels, onDelete, category }: {
  rating: Rating; labels: string[]; onDelete?: () => void; category: string;
}) {
  const { fmtDate } = useOrg();
  return (
    <Stack direction="row" spacing={2} justifyContent="space-between" alignItems="flex-start">
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
          <Stars value={rating.stars} max={MAX_STARS} readOnly size="small" />
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: BRAND.primary }}>{labelFor(labels, rating.stars)}</Typography>
        </Stack>
        {rating.comment && <Typography sx={{ fontSize: 14, mt: 0.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{rating.comment}</Typography>}
        <Typography variant="caption" color="text.secondary">
          {fmtDate(rating.ratedOn)}{rating.ratedBy ? ` · by ${rating.ratedBy}` : ''}
        </Typography>
      </Box>
      {onDelete && (
        <IconButton size="small" aria-label={`Delete ${category} rating of ${fmtDate(rating.ratedOn)}`} onClick={onDelete} sx={{ color: BRAND.red }}>
          <DeleteOutlineIcon fontSize="small" />
        </IconButton>
      )}
    </Stack>
  );
}

function CategoryCard({ c, labels, onDelete }: { c: CategoryRatings; labels: string[]; onDelete?: (r: Rating) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Panel sx={{ p: 2.5 }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: 16, fontWeight: 700, wordBreak: 'break-word' }}>{c.name}</Typography>
        {!c.active && <TypeChip label="Inactive" tone="grey" />}
      </Stack>
      {c.current
        ? <RatingLine category={c.name} rating={c.current} labels={labels} onDelete={onDelete && (() => onDelete(c.current!))} />
        : <Typography variant="body2" color="text.secondary">Not rated yet.</Typography>}
      {!!c.history.length && (
        <>
          <Button size="small" sx={{ mt: 1, ml: -0.5 }} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Hide history' : `History (${c.history.length})`}
          </Button>
          <Collapse in={open} unmountOnExit>
            <Stack spacing={1.5} sx={{ mt: 1, pl: 2, borderLeft: `2px solid ${BRAND.border}` }}>
              {c.history.map((r) => (
                <RatingLine key={r.id} category={c.name} rating={r} labels={labels} onDelete={onDelete && (() => onDelete(r))} />
              ))}
            </Stack>
          </Collapse>
        </>
      )}
    </Panel>
  );
}

/** Rating tab of the student profile: the current rating of each category, with its history. */
export function StudentRatingTab({ studentId, name, manage }: { studentId: string; name: string; manage: boolean }) {
  const { orgId } = useOrg();
  const refresh = useRefreshRecords();
  const ratings = useStudentRatings(studentId);
  const [rating, setRating] = useState(false);
  const [del, setDel] = useState<Rating | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: (r: Rating) => api.del(`/orgs/${orgId}/students/${studentId}/ratings/${r.id}`),
    onSuccess: () => { setError(null); setDel(null); refresh(); },
    onError: (e) => { setError(errorMessage(e)); setDel(null); },
  });
  if (ratings.isLoading) return <Loading />;
  if (!ratings.data) return <Alert severity="error">{errorMessage(ratings.error)}</Alert>;
  const { categories, overall, rated, labels } = ratings.data;
  return (
    <SectionCard title="Rating" sx={{ height: 'auto' }}
      action={manage ? <Button variant="contained" onClick={() => setRating(true)}>Rate Student</Button> : undefined}>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      {!categories.length ? <EmptyState text="No rating categories yet." icon={<StarOutlineIcon />} /> : (
        <Stack spacing={2}>
          {overall !== undefined && overall !== null && (
            <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
              <Typography sx={{ fontSize: 36, fontWeight: 700, lineHeight: 1, color: BRAND.primary }}>{overall.toFixed(1)}</Typography>
              <Box>
                <Stars value={overall} max={MAX_STARS} precision={0.1} readOnly />
                <Typography variant="body2" color="text.secondary">
                  Overall · average of {rated} {rated === 1 ? 'category' : 'categories'}
                </Typography>
              </Box>
            </Stack>
          )}
          {categories.map((c) => <CategoryCard key={c.categoryId} c={c} labels={labels} onDelete={manage ? setDel : undefined} />)}
        </Stack>
      )}
      {rating && <RateStudentDialog student={{ id: studentId, name }} onClose={() => setRating(false)} />}
      <ConfirmDialog open={!!del} title="Delete rating" danger confirmLabel="Delete" text="Delete this rating? This cannot be undone."
        onClose={() => setDel(null)} onConfirm={() => del && remove.mutate(del)} />
    </SectionCard>
  );
}
