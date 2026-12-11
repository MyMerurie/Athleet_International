import { useEffect, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import {
  Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, InputAdornment,
  Paper, Popover, Stack, TextField, Tooltip, Typography, useTheme, type SxProps, type Theme,
  MenuItem,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import { BRAND } from '../theme';

/* ---------- page chrome ---------- */

/** Short bar used under titles across the app: orange, or the academy's underline colour. */
export function Underline({ width = 48, sx }: { width?: number; sx?: SxProps<Theme> }) {
  return <Box sx={{ width, height: 3, borderRadius: 2, bgcolor: (t) => t.surfaces.accentBar, ...sx }} />;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  const { surfaces } = useTheme();
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'flex-start' }}
      spacing={2} sx={{ mb: 3, ...(surfaces.pageHeaderBg && { bgcolor: surfaces.pageHeaderBg, borderRadius: 2, px: 3, py: 2.5 }) }}>
      <Box>
        <Typography component="h1" sx={{ fontSize: { xs: 26, md: 32 }, fontWeight: 700, lineHeight: 1.2, color: surfaces.pageHeaderText ?? surfaces.pageText ?? '#111' }}>{title}</Typography>
        <Underline sx={{ mt: 0.75 }} />
        {subtitle && <Typography sx={{ mt: 1.5, fontSize: 14, color: surfaces.pageHeaderText ?? 'primary.main' }}>{subtitle}</Typography>}
      </Box>
      {actions && <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>{actions}</Stack>}
    </Stack>
  );
}

/** White, softly raised button for page-level actions (e.g. "Import Students"). */
export function HeaderButton({ icon, children, onClick, disabled }: {
  icon?: ReactNode; children: ReactNode; onClick?: () => void; disabled?: boolean;
}) {
  return (
    <Button onClick={onClick} disabled={disabled} startIcon={icon}
      sx={{ bgcolor: '#fff', color: BRAND.text, boxShadow: BRAND.cardShadow, px: 2.5, py: 1, '&:hover': { bgcolor: '#fff', boxShadow: '0 4px 12px rgba(16,24,40,0.12)' } }}>
      {children}
    </Button>
  );
}

/** White card used for every content block. */
export function Panel({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  return <Paper variant="outlined" sx={{ overflow: 'hidden', ...sx }}>{children}</Paper>;
}

/* ---------- table card ---------- */

export function SearchBox({ value, onChange, placeholder = 'Search' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <TextField
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      sx={{ width: { xs: '100%', sm: 280 }, '& .MuiOutlinedInput-root': { bgcolor: '#fff' } }}
      inputProps={{ maxLength: 100, 'aria-label': placeholder }}
      InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" sx={{ color: BRAND.muted }} /></InputAdornment> }}
    />
  );
}

/** Round icon button: the light blue filter button and the red add button. */
export function RoundButton({ title, onClick, tone, active, children }: {
  title: string; onClick: (e: MouseEvent<HTMLElement>) => void; tone: 'filter' | 'add'; active?: boolean; children: ReactElement;
}) {
  const add = tone === 'add';
  return (
    <Tooltip title={title}>
      <IconButton aria-label={title} onClick={onClick}
        sx={{
          width: 40, height: 40,
          bgcolor: (t) => (add ? BRAND.red : active ? t.palette.primary.main : alpha(t.palette.primary.main, 0.08)),
          color: add ? '#fff' : active ? 'primary.contrastText' : 'primary.main',
          boxShadow: add ? '0 4px 10px rgba(231,76,60,0.35)' : 'none',
          '&:hover': { bgcolor: (t) => (add ? BRAND.redDark : active ? t.palette.primary.main : alpha(t.palette.primary.main, 0.16)) },
        }}>
        {children}
      </IconButton>
    </Tooltip>
  );
}

/**
 * The list card from the designs: a toolbar (left slot, search, filter, add) above the table, and a footer.
 * Pass `onFilter` only where the backend accepts filters, and `onAdd` only when the user may create.
 */
export function TableCard(props: {
  toolbarLeft?: ReactNode;
  search?: string;
  onSearch?: (v: string) => void;
  onFilter?: (e: MouseEvent<HTMLElement>) => void;
  filterActive?: boolean;
  onAdd?: () => void;
  addLabel?: string;
  toolbar?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const hasTools = props.onSearch || props.onFilter || props.onAdd || props.toolbarLeft || props.toolbar;
  return (
    <Panel>
      {hasTools && (
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} justifyContent="space-between"
          sx={{ px: 3, py: 2.5, minHeight: 80 }}>
          <Box sx={{ minWidth: 0 }}>{props.toolbarLeft}</Box>
          {props.toolbar ?? (
            <Stack direction="row" spacing={2} alignItems="center" justifyContent="flex-end">
              {props.onSearch && <SearchBox value={props.search ?? ''} onChange={props.onSearch} />}
              {props.onFilter && (
                <RoundButton title="Filter" tone="filter" active={props.filterActive} onClick={props.onFilter}>
                  <FilterAltOutlinedIcon fontSize="small" />
                </RoundButton>
              )}
              {props.onAdd && (
                <RoundButton title={props.addLabel ?? 'Add'} tone="add" onClick={props.onAdd}>
                  <AddIcon />
                </RoundButton>
              )}
            </Stack>
          )}
        </Stack>
      )}
      <Box sx={{ overflowX: 'auto' }}>{props.children}</Box>
      {props.footer}
    </Panel>
  );
}

/** ‹ [n] › pager from the designs. Shows up to five page numbers around the current one. */
export function SquarePagination({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  const start = Math.max(0, Math.min(page - 2, pages - 5));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
  const sq = (active = false) => ({
    width: 36, height: 36, borderRadius: '4px', fontSize: 14, fontWeight: 500,
    bgcolor: (t: Theme) => (active ? t.palette.primary.main : alpha(t.palette.primary.main, 0.06)),
    color: active ? 'primary.contrastText' : 'primary.main',
    '&.Mui-disabled': { color: (t: Theme) => alpha(t.palette.primary.main, 0.3) },
  });
  return (
    <Stack direction="row" spacing={1.5} justifyContent="flex-end" alignItems="center" sx={{ px: 3, py: 2.5 }}>
      {total > 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mr: 'auto' }}>
          {page * size + 1}–{Math.min(total, (page + 1) * size)} of {total}
        </Typography>
      )}
      <ButtonBase aria-label="Previous page" disabled={page === 0} onClick={() => onPage(page - 1)} sx={sq()}><ChevronLeftIcon /></ButtonBase>
      {nums.map((n) => (
        <ButtonBase key={n} aria-label={`Page ${n + 1}`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)} sx={sq(n === page)}>
          {n + 1}
        </ButtonBase>
      ))}
      <ButtonBase aria-label="Next page" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} sx={sq()}><ChevronRightIcon /></ButtonBase>
    </Stack>
  );
}

/** Pill-shaped segmented control, used for status tabs inside card toolbars. */
export function Segmented<T extends string | number>({ value, options, onChange }: {
  value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void;
}) {
  return (
    // Its own white backing keeps the unselected labels readable on a coloured page or header.
    <Stack direction="row" role="tablist" sx={{ bgcolor: '#fff', backgroundImage: (t) => `linear-gradient(${alpha(t.palette.primary.main, 0.06)}, ${alpha(t.palette.primary.main, 0.06)})`, borderRadius: 999, p: 0.5, display: { xs: 'flex', md: 'inline-flex' }, flexWrap: { xs: 'nowrap', md: 'wrap' } }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <ButtonBase key={String(o.value)} role="tab" aria-selected={on} onClick={() => onChange(o.value)}
            sx={{
              // On a phone the choices share one line, however many there are.
              flex: { xs: '1 1 auto', md: '0 1 auto' }, px: { xs: 0.75, md: 2 }, py: { xs: 1.25, md: 0.75 }, borderRadius: 999,
              fontSize: { xs: 13, md: 14 }, lineHeight: 1.4, fontWeight: 500, whiteSpace: { xs: 'normal', md: 'nowrap' },
              color: on ? 'primary.contrastText' : 'primary.main', bgcolor: on ? 'primary.main' : 'transparent',
              transition: 'background-color .15s',
            }}>
            {o.label}
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

/** Anchored filter panel with Apply / Clear. */
export function FilterPopover({ anchorEl, onClose, onApply, onClear, children }: {
  anchorEl: HTMLElement | null; onClose: () => void; onApply: () => void; onClear: () => void; children: ReactNode;
}) {
  return (
    <Popover open={!!anchorEl} anchorEl={anchorEl} onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: { mt: 1, p: 2.5, width: 300, borderRadius: 2, boxShadow: '0 8px 28px rgba(16,24,40,0.14)' } } }}>
      <Typography fontWeight={700}>Filters</Typography>
      <Underline width={28} sx={{ mt: 0.5, mb: 2 }} />
      <Stack spacing={2}>{children}</Stack>
      <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
        <Button onClick={onClear}>Clear</Button>
        <Button variant="contained" onClick={onApply}>Apply</Button>
      </Stack>
    </Popover>
  );
}

/* ---------- pills and chips ---------- */

export type Tone = 'green' | 'grey' | 'blue' | 'red' | 'orange';
const TONES: Record<Tone, string> = {
  green: BRAND.green, grey: '#9CA3AF', blue: BRAND.primary, red: BRAND.red, orange: BRAND.orange,
};

/** Outlined pill with a coloured dot, e.g. "● Active". */
export function StatusPill({ label, tone }: { label: string; tone: Tone }) {
  const c = TONES[tone];
  return (
    <Box component="span" sx={{
      display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, height: 32, borderRadius: 999,
      border: `1px solid ${c}`, color: BRAND.text, fontSize: 14, whiteSpace: 'nowrap', bgcolor: '#fff',
    }}>
      <Box component="span" sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: c, flexShrink: 0 }} />
      {label}
    </Box>
  );
}

/** Tinted, square-cornered tag, e.g. "Head Office" (blue) or "Student" (green). */
export function TypeChip({ label, tone, small }: { label: string; tone: 'blue' | 'green' | 'orange' | 'grey'; small?: boolean }) {
  const c = TONES[tone];
  return (
    <Box component="span" sx={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: small ? 0 : 100, px: small ? 1 : 1.5,
      height: small ? 24 : 36, borderRadius: '4px', border: `1px solid ${c}`, bgcolor: alpha(c, 0.14), color: c,
      fontSize: small ? 12 : 14, fontWeight: 500, whiteSpace: 'nowrap',
    }}>
      {label}
    </Box>
  );
}

/** Solid rounded count, e.g. the pink student count or the orange headcount. */
export function CountPill({ value, color = 'pink', onClick }: { value: ReactNode; color?: 'pink' | 'orange' | 'blue'; onClick?: () => void }) {
  const bg = color === 'pink' ? BRAND.pink : color === 'orange' ? BRAND.orange : BRAND.primary;
  return (
    <Box component={onClick ? ButtonBase : 'span'} onClick={onClick} sx={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 68, height: 36, px: 2,
      borderRadius: 999, bgcolor: bg, color: '#fff', fontSize: 14, fontWeight: 500,
    }}>
      {value}
    </Box>
  );
}

/* ---------- cards ---------- */

/** Card with a title, an orange underline, an optional ⓘ tip and an optional corner action. */
export function SectionCard({ title, info, action, children, sx, bodySx }: {
  title: ReactNode; info?: string; action?: ReactNode; children: ReactNode; sx?: SxProps<Theme>; bodySx?: SxProps<Theme>;
}) {
  const { surfaces } = useTheme();
  return (
    <Panel sx={{ height: '100%', display: 'flex', flexDirection: 'column', ...sx }}>
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between"
        sx={{ px: 3, pt: 3, ...(surfaces.cardHeaderBg && { bgcolor: surfaces.cardHeaderBg, py: 2 }) }}>
        <Box>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography sx={{ fontSize: 20, fontWeight: 700, color: surfaces.cardHeaderText ?? '#111' }}>{title}</Typography>
            {info && (
              <Tooltip title={info}><InfoOutlinedIcon sx={{ fontSize: 20, color: surfaces.cardHeaderText ?? BRAND.muted }} aria-label={info} /></Tooltip>
            )}
          </Stack>
          <Underline width={42} sx={{ mt: 1 }} />
        </Box>
        {action}
      </Stack>
      <Box sx={{ p: 3, pt: 2, ...(surfaces.cardHeaderBg && { pt: 3 }), flexGrow: 1, ...bodySx }}>{children}</Box>
    </Panel>
  );
}

/** Label on the left, blue value on the right, divided rows (Academy Profile style). */
export function KeyValueList({ rows }: { rows: { label: string; value?: ReactNode }[] }) {
  return (
    <Box>
      {rows.map((r, i) => (
        <Stack key={r.label} direction="row" justifyContent="space-between" alignItems="center" spacing={2}
          sx={{ py: 2, borderBottom: i < rows.length - 1 ? `1px solid ${BRAND.border}` : 0 }}>
          <Typography sx={{ fontSize: 14, color: BRAND.text }}>{r.label}</Typography>
          <Typography component="div" sx={{ fontSize: 14, fontWeight: 500, color: BRAND.primary, textAlign: 'right', wordBreak: 'break-word' }}>
            {r.value === undefined || r.value === null || r.value === '' ? '-' : r.value}
          </Typography>
        </Stack>
      ))}
    </Box>
  );
}

export function EmptyState({ text, icon }: { text: string; icon?: ReactNode }) {
  return (
    <Stack alignItems="center" spacing={1.5} sx={{ py: 6, px: 2, textAlign: 'center', color: 'text.secondary' }}>
      <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: alpha(BRAND.primary, 0.08), color: BRAND.primary, display: 'grid', placeItems: 'center' }}>
        {icon ?? <InboxOutlinedIcon />}
      </Box>
      <Typography>{text}</Typography>
    </Stack>
  );
}

/* ---------- dropdowns ---------- */

/**
 * Put after a dropdown's items: with nothing to list, it says so (and what to do) instead of opening as an empty box.
 * Pass the query that fills the list so "still loading" and "failed" are not reported as "none".
 */
export function emptyOption(list: readonly unknown[] | undefined, text: string, query?: { isLoading: boolean; isError: boolean }) {
  if (list?.length) return null;
  return (
    <MenuItem key="empty" disabled sx={{ whiteSpace: 'normal', fontStyle: 'italic', fontSize: 14, '&.Mui-disabled': { opacity: 0.8 } }}>
      {query?.isLoading ? 'Loading…' : query?.isError ? 'Could not load this list. Close and try again.' : text}
    </MenuItem>
  );
}

/* ---------- dialogs ---------- */

export function ConfirmDialog(props: {
  open: boolean; title: string; text: string; confirmLabel?: string; danger?: boolean;
  onClose: () => void; onConfirm: () => Promise<unknown> | void | null;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={props.open} onClose={props.onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{props.title}</DialogTitle>
      <DialogContent><DialogContentText>{props.text}</DialogContentText></DialogContent>
      <DialogActions>
        <Button onClick={props.onClose}>Cancel</Button>
        <Button
          variant="contained"
          color={props.danger ? 'error' : 'primary'}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try { await props.onConfirm(); } finally { setBusy(false); }
          }}
        >
          {props.confirmLabel ?? 'Confirm'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/* ---------- hooks and helpers ---------- */

/** Debounced value for search boxes, so typing doesn't send a request per keystroke. */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Form state helper: values, per-field errors (from the API's 400 field list), setters. */
export function useForm<T extends Record<string, unknown>>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof T>(k: K) => (v: T[K]) => setValues((s) => ({ ...s, [k]: v }));
  const field = (k: keyof T & string) => ({
    value: (values[k] ?? '') as string,
    onChange: (e: { target: { value: string } }) => setValues((s) => ({ ...s, [k]: e.target.value })),
    error: !!errors[k],
    helperText: errors[k],
  });
  return { values, setValues, errors, setErrors, set, field };
}

/** Converts '' to undefined so optional fields are omitted rather than sent as empty strings. */
export function clean<T extends Record<string, unknown>>(o: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) out[k] = typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v;
  return out as T;
}
