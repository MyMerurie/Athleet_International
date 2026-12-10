import { useState } from 'react';
import { Alert, Box, Stack, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import NumbersIcon from '@mui/icons-material/Numbers';
import RocketLaunchOutlinedIcon from '@mui/icons-material/RocketLaunchOutlined';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Navigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import type { ReportColumnKind, ReportTable } from '../../api/types';
import { EmptyState, FilterPopover, Panel, SquarePagination, TableCard, useDebounced } from '../../components/common';
import { Loading } from '../../App';
import { useOrg } from '../../org/OrgContext';
import { BRAND, TINT } from '../../theme';
import { findReport, type FilterKey, type ReportInfo } from './catalog';
import { FigureCard, ReportHeader, Select, batchesFor, named, plain, useExport, useReportOptions } from './shared';
import { Table } from '../../components/Table';

const SIZE = 25;
/** Columns of long text get room; short codes and numbers stay on one line. */
const MIN_WIDTH: Record<string, number> = { Roster: 200, Reason: 180, Name: 140, 'Training Times': 190, Subject: 160 };
const UNBROKEN = new Set(['Student ID', 'Gender', 'Mobile', 'Duration', 'Kit Size']);
type Values = Record<string, string>;

const FIXED: Partial<Record<FilterKey, { param: string; label: string; options: [string, string][] }>> = {
  channel: { param: 'channel', label: 'Channel', options: [['EMAIL', 'Email'], ['SMS', 'SMS']] },
  scope: { param: 'scope', label: 'Recipient Group', options: [['ACADEMY', 'Academy'], ['CENTER', 'Class'], ['BATCH', 'Batch'], ['STUDENT_STAFF', 'Individual']] },
  batchStatus: { param: 'status', label: 'Status', options: [['ACTIVE', 'Active'], ['INACTIVE', 'Inactive']] },
  shiftStatus: { param: 'status', label: 'Status', options: [['IN', 'Not punched out'], ['OUT', 'Punched out']] },
  planStatus: { param: 'status', label: 'Status', options: [['PUBLISHED', 'Published'], ['DRAFT', 'Draft']] },
  audience: { param: 'audience', label: 'Students or Staff', options: [['STUDENT', 'Students'], ['STAFF', 'Staff']] },
  loggedIn: { param: 'loggedIn', label: 'Has Logged In', options: [['true', 'Yes'], ['false', 'No']] },
};

function Filters({ keys, values, onChange }: { keys: FilterKey[]; values: Values; onChange: (v: Values) => void }) {
  const { centerLabel, can } = useOrg();
  const options = useReportOptions();
  const o = options.data;
  const set = (change: Values) => onChange({ ...values, ...change });
  const get = (k: string) => values[k] ?? '';
  return (
    <>
      {options.isError && <Alert severity="error">{errorMessage(options.error)}</Alert>}
      {keys.map((key) => {
        const fixed = FIXED[key];
        if (fixed) {
          // Students-or-staff only matters to someone who may see both.
          if (key === 'audience' && !(can('STUDENT') && can('STAFF'))) return null;
          return (
            <Select key={key} label={fixed.label} value={get(fixed.param)} onChange={(v) => set({ [fixed.param]: v })}
              options={fixed.options.map(([value, label]) => ({ value, label: label === 'Class' ? centerLabel : label }))} />
          );
        }
        switch (key) {
          case 'class':
            return <Select key={key} label={centerLabel} value={get('centerId')} options={named(o?.classes ?? [])}
              onChange={(v) => set({ centerId: v, batchId: '' })} />;
          case 'batch': {
            const batches = batchesFor(o, get('centerId'));
            return <Select key={key} label="Batch" value={get('batchId')} options={named(batches)} loading={options.isLoading}
              empty={get('centerId') || o?.classes.length === 1 ? `No batches in this ${centerLabel.toLowerCase()} yet` : `Choose a ${centerLabel.toLowerCase()} first`}
              onChange={(v) => set({ batchId: v })} />;
          }
          case 'staff':
            return <Select key={key} label="Staff" value={get('userId')} options={named(o?.staff ?? [])} onChange={(v) => set({ userId: v })} />;
          case 'tag':
            return <Select key={key} label="Tag" value={get('tag')} options={plain(o?.tags ?? [])} onChange={(v) => set({ tag: v })} />;
          case 'kitSize':
            return <Select key={key} label="Kit Size" value={get('kitSize')} onChange={(v) => set({ kitSize: v })}
              options={[...plain(o?.kitSizes ?? []), { value: 'NONE', label: 'Not set' }]} />;
          case 'role':
            return <Select key={key} label="Role" value={get('role')} onChange={(v) => set({ role: v })}
              options={plain([...(can('STUDENT') ? ['Student'] : []), ...(o?.roles ?? [])])} />;
          case 'reason':
            return <TextField key={key} label="Reason contains" value={get('reason')} onChange={(e) => set({ reason: e.target.value })}
              inputProps={{ maxLength: 100 }} />;
          case 'range':
            return (
              <Stack key={key} spacing={2}>
                <TextField label="From" type="date" value={get('from')} onChange={(e) => set({ from: e.target.value })} InputLabelProps={{ shrink: true }} />
                <TextField label="To" type="date" value={get('to')} onChange={(e) => set({ to: e.target.value })} InputLabelProps={{ shrink: true }}
                  error={!!get('from') && !!get('to') && get('to') < get('from')}
                  helperText={get('from') && get('to') && get('to') < get('from') ? 'Before the start date' : undefined} />
              </Stack>
            );
          default:
            return null;
        }
      })}
    </>
  );
}

const BADGE_COLORS: Record<string, string> = {
  yes: BRAND.green, no: BRAND.red, active: BRAND.green, inactive: '#6B7280', published: BRAND.green, draft: '#6B7280',
  sent: BRAND.green, logged: BRAND.primary, failed: BRAND.red,
};

function Value({ value, kind, column }: { value: string | null; kind: ReportColumnKind; column: string }) {
  const { fmtDate, fmtDateTime } = useOrg();
  if (value === null || value === '') return <>-</>;
  if (kind === 'DATE') return <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{fmtDate(value)}</Box>;
  if (kind === 'DATETIME') return <Box component="span" sx={{ display: 'inline-block', minWidth: 90 }}>{fmtDateTime(value)}</Box>;
  if (kind !== 'BADGE') return <>{value}</>;
  // Being outside the geofence is a warning, so there "Yes" is the red one.
  const color = column === 'Outside Geofence' ? (value === 'Yes' ? BRAND.red : BRAND.green)
    : BADGE_COLORS[value.toLowerCase()] ?? BRAND.primary;
  return (
    <Box component="span" sx={{
      display: 'inline-block', minWidth: 72, textAlign: 'center', px: 1.5, py: 0.75, borderRadius: 999,
      bgcolor: TINT[color]?.fill ?? alpha(color, 0.14), color: BRAND.text, fontSize: 13, whiteSpace: 'nowrap',
    }}>
      {value}
    </Box>
  );
}

const LOGIN_LOOKS = [
  { color: BRAND.orange, icon: <GroupsOutlinedIcon /> },
  { color: BRAND.greenDark, icon: <LoginIcon /> },
  { color: BRAND.red, icon: <LogoutIcon /> },
];
const TONES = [BRAND.primary, BRAND.green, BRAND.orange, BRAND.pink];

function Summary({ slug, summary }: { slug: string; summary: ReportTable['summary'] }) {
  if (!summary.length) return null;
  if (slug === 'login-status') {
    return (
      <Box sx={{ display: 'grid', gap: 3, mb: 3, gridTemplateColumns: { xs: '1fr', lg: summary.length > 1 ? '1fr 1fr' : '1fr' } }}>
        {summary.map((g) => (
          <Panel key={g.title} sx={{ p: 2 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ color: BRAND.primary, mb: 1.5 }}>
              {g.title === 'Student' ? <SchoolOutlinedIcon /> : <GroupsOutlinedIcon />}
              <Typography component="h2" sx={{ fontSize: 20, fontWeight: 700 }}>{g.title}</Typography>
            </Stack>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' } }}>
              {g.figures.map((f, i) => (
                <FigureCard key={f.label} labelFirst color={LOGIN_LOOKS[i].color} icon={LOGIN_LOOKS[i].icon}
                  label={i === 0 ? `Total ${g.title}` : f.label} value={f.value.toLocaleString()} />
              ))}
            </Box>
          </Panel>
        ))}
      </Box>
    );
  }
  const group = summary[0];
  return (
    <Box component="section" aria-label={group.title} sx={{ mb: 3 }}>
      {group.title !== 'Totals' && <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700, mb: 1.5 }}>{group.title}</Typography>}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
        {group.figures.map((f, i) => (
          <FigureCard key={f.label} color={TONES[i % TONES.length]} icon={<NumbersIcon />} label={f.label} value={f.value.toLocaleString()} />
        ))}
      </Box>
    </Box>
  );
}

function Report({ report }: { report: ReportInfo }) {
  const { orgId, centerLabel, can } = useOrg();
  const info = report.table!;
  const subtitle = (!can('STAFF') && info.subtitleWithoutStaff) || info.subtitle;
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState<Values>({});
  const [draft, setDraft] = useState<Values>({});
  const [filterEl, setFilterEl] = useState<HTMLElement | null>(null);
  const [page, setPage] = useState(0);
  const term = useDebounced(search.trim());
  const query: Record<string, string | undefined> = { search: term || undefined };
  for (const [k, v] of Object.entries(applied)) query[k] = v.trim() || undefined;
  const table = useQuery({
    queryKey: ['report', orgId, report.slug, query, page],
    queryFn: () => api.get<ReportTable>(`/orgs/${orgId}/reports/${report.slug}`, { ...query, page, size: SIZE }),
    placeholderData: keepPreviousData,
  });
  const csv = useExport(report.slug, query, `${report.slug}.csv`);
  const data = table.data;
  const filtered = Object.values(applied).some((v) => v.trim());
  const invalid = !!draft.from && !!draft.to && draft.to < draft.from;
  const centred = (kind: ReportColumnKind) => (kind === 'NUMBER' || kind === 'BADGE' ? 'center' : 'left');
  return (
    <>
      <ReportHeader title={info.title} subtitle={subtitle} onExport={data?.total ? csv.run : undefined} exporting={csv.busy} />
      {csv.alert}
      {data && <Summary slug={report.slug} summary={data.summary} />}
      <TableCard
        search={search} onSearch={(v) => { setSearch(v); setPage(0); }}
        filterActive={filtered}
        onFilter={(e) => { setDraft(applied); setFilterEl(e.currentTarget); }}
        footer={data && <SquarePagination page={page} size={SIZE} total={data.total} onPage={setPage} />}
      >
        {table.isError ? <Alert severity="error" sx={{ mx: 3, mb: 2 }}>{errorMessage(table.error)}</Alert>
          : !data ? <Loading />
            : !data.rows.length ? <EmptyState text="Nothing to show in this report." />
              : (
                <Table aria-label={info.title} sx={{ '& .MuiTableCell-root': { px: 1.5 } }}>
                  <TableHead>
                    <TableRow>
                      {data.columns.map((c, i) => (
                        <TableCell key={c.label} align={centred(c.kind)} sx={i === 0 ? { '&&': { pl: 3 } } : undefined}>
                          {c.label === 'Class' ? centerLabel : c.label}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.rows.map((row, n) => (
                      <TableRow key={n} hover>
                        {data.columns.map((c, i) => (
                          <TableCell key={c.label} align={centred(c.kind)}
                            data-primary={i === Math.max(0, data.columns.findIndex((x) => x.label.includes('Name'))) || undefined}
                            sx={{
                              ...(i === 0 && { '&&': { pl: 3 } }), overflowWrap: 'break-word', minWidth: MIN_WIDTH[c.label],
                              ...(UNBROKEN.has(c.label) && { whiteSpace: 'nowrap' }),
                            }}>
                            <Value value={row[i]} kind={c.kind} column={c.label} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
      </TableCard>
      <FilterPopover anchorEl={filterEl} onClose={() => setFilterEl(null)}
        onApply={() => { if (invalid) return; setApplied(draft); setPage(0); setFilterEl(null); }}
        onClear={() => { setDraft({}); setApplied({}); setPage(0); setFilterEl(null); }}>
        <Filters keys={info.filters} values={draft} onChange={setDraft} />
      </FilterPopover>
    </>
  );
}

/** /reports/:slug: a table report, or the Coming soon note for the ones with no data behind them. */
export function TableReportPage() {
  const { orgId } = useOrg();
  const { slug = '' } = useParams();
  const report = findReport(slug);
  if (report?.soon) {
    return (
      <>
        <ReportHeader title={report.label} subtitle="Coming soon" />
        <Panel><EmptyState icon={<RocketLaunchOutlinedIcon />} text="Coming soon. The app does not record the data for this report yet." /></Panel>
      </>
    );
  }
  if (!report?.table) return <Navigate to={`/org/${orgId}/reports`} replace />;
  // A fresh page per report, so one report's filters are never sent to another.
  return <Report key={report.slug} report={report} />;
}
