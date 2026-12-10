import { useState } from 'react';
import {
  Alert, Box, IconButton, MenuItem, Stack, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom';
import { api, errorMessage, saveFile } from '../../api/client';
import type { AgeBand, AssessmentReport, Gender, Leaderboard } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import {
  EmptyState, HeaderButton, PageHeader, SearchBox, SquarePagination, TableCard, useDebounced, emptyOption } from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { GENDER_LABEL, GradeBadge, Rank, reading } from './grades';
import { Table } from '../../components/Table';
import { PageTabs } from '../../components/PageTabs';

const PAGE_SIZE = 25;
const OVERALL = 'overall';
const AGE_BANDS: { value: AgeBand; label: string }[] = [
  { value: 'UNDER_6', label: 'Under 6' }, { value: 'AGE_6_8', label: '6-8' }, { value: 'AGE_9_11', label: '9-11' },
  { value: 'AGE_12_14', label: '12-14' }, { value: 'AGE_15_17', label: '15-17' }, { value: 'ADULT', label: '18+' },
];

type View = 'report' | 'leaderboard';

function Pick({ label, value, onChange, options, any, width = 170 }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[];
  any?: string; width?: number;
}) {
  return (
    <TextField select size="small" label={label} value={value || (any ? 'ALL' : '')} sx={{ width: { xs: '100%', sm: width } }}
      onChange={(e) => onChange(e.target.value === 'ALL' ? '' : e.target.value)}>
      {any && <MenuItem value="ALL">{any}</MenuItem>}
      {options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
      {emptyOption(options, `No ${label.toLowerCase()} in this report yet`)}
    </TextField>
  );
}

export function ReportDetailPage() {
  const { orgId, access, centerLabel, fmtDate } = useOrg();
  const { assessmentId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const view: View = params.get('view') === 'leaderboard' ? 'leaderboard' : 'report';
  const [centerId, setCenterId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(0);
  const [ranking, setRanking] = useState(OVERALL);
  const [gender, setGender] = useState('');
  const [ageBand, setAgeBand] = useState('');
  const [rankPage, setRankPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const base = `/orgs/${orgId}/assessment`;

  const report = useQuery({
    queryKey: ['assessment-report', orgId, assessmentId, centerId, batchId, q, page],
    queryFn: () => api.get<AssessmentReport>(`${base}/reports/${assessmentId}`, { centerId, batchId, search: q, page, size: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const r = report.data;
  const ranked = r?.parameters.filter((p) => p.betterWhen !== 'NOT_RANKED') ?? [];
  const testRanking = ranking.startsWith(`${OVERALL}:`) ? ranking.slice(OVERALL.length + 1) : '';
  const overall = ranking === OVERALL || !!testRanking;
  const parameter = ranked.find((p) => p.id === ranking);

  const board = useQuery({
    queryKey: ['leaderboard', orgId, assessmentId, ranking, centerId, batchId, gender, ageBand, rankPage],
    queryFn: () => api.get<Leaderboard>(`${base}/leaderboard${overall ? '/overall' : ''}`, {
      assessmentId, testId: testRanking, parameterId: overall ? undefined : ranking,
      centerId, batchId, gender, ageBand, page: rankPage, size: PAGE_SIZE,
    }),
    enabled: view === 'leaderboard',
    placeholderData: keepPreviousData,
  });
  const exportCsv = useMutation({
    mutationFn: () => api.download(`${base}/reports/${assessmentId}/export`, { centerId, batchId }),
    onSuccess: (blob) => saveFile(blob, 'assessment-report.csv'),
    onError: (e) => setError(errorMessage(e)),
  });

  const back = (
    <IconButton component={RouterLink} to={`/org/${orgId}/reports/assessments`} aria-label="Back to Reports/Leaderboards"
      sx={{ color: '#111', mt: 0.25 }}>
      <ArrowBackIcon />
    </IconButton>
  );
  if (report.isLoading) return <Loading />;
  if (!r) return <>{back}<Alert severity="error">{errorMessage(report.error)}</Alert></>;

  const restart = () => { setPage(0); setRankPage(0); };
  const groupFilters = (
    <>
      {!access.centerId && r.classes.length > 1 && (
        <Pick label={centerLabel} any="All" value={centerId} options={r.classes.map((c) => ({ value: c.id, label: c.name }))}
          onChange={(v) => { setCenterId(v); setBatchId(''); restart(); }} />
      )}
      <Pick label="Batch" any="All batches" value={batchId}
        options={r.batches.filter((b) => !centerId || b.centerId === centerId).map((b) => ({ value: b.id, label: b.name }))}
        onChange={(v) => { setBatchId(v); restart(); }} />
    </>
  );

  const rankings = [
    { value: OVERALL, label: 'Overall score (percentile average)' },
    ...(r.tests.length > 1 ? r.tests.map((t) => ({ value: `${OVERALL}:${t.id}`, label: `Overall: ${t.name}` })) : []),
    ...ranked.map((p) => ({ value: p.id, label: r.tests.length > 1 ? `${p.name} (${p.testName})` : p.name })),
  ];

  const reportTable = (
    <TableCard
      toolbar={(
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} flexWrap="wrap" useFlexGap>
          {groupFilters}
          <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(0); }} placeholder="Search student" />
        </Stack>
      )}
      footer={<SquarePagination page={page} size={PAGE_SIZE} total={r.students.total} onPage={setPage} />}
    >
      {!r.students.items.length ? <EmptyState text={q ? 'No students match.' : 'No completed scores here.'} icon={<DescriptionOutlinedIcon />} /> : (
        <Table size="small">
          <TableHead><TableRow>
            <TableCell sx={{ pl: 3, minWidth: 180, position: 'sticky', left: 0, zIndex: 1 }}>Student</TableCell>
            <TableCell>Batch</TableCell>
            {r.parameters.map((p) => (
              <TableCell key={p.id} align="center" sx={{ minWidth: 110 }}>
                {p.name}
                <Typography variant="caption" display="block" color="text.secondary">
                  {[r.tests.length > 1 ? p.testName : null, p.unit].filter(Boolean).join(' · ') || p.area}
                </Typography>
              </TableCell>
            ))}
          </TableRow></TableHead>
          <TableBody>
            {r.students.items.map((s) => {
              const cells = new Map(s.cells.map((c) => [c.parameterId, c]));
              return (
                <TableRow key={s.studentId} hover>
                  <TableCell sx={{ pl: 3, position: 'sticky', left: 0, bgcolor: '#fff' }}>
                    <Typography variant="body2" fontWeight={500} component={RouterLink} to={`/org/${orgId}/students/${s.studentId}`}
                      sx={{ color: 'inherit', textDecoration: 'none', '&:hover': { color: BRAND.primary } }}>
                      {s.name}
                    </Typography>
                    <Typography variant="caption" display="block" color="text.secondary">
                      ID {s.studentNo}{s.gender ? ` · ${GENDER_LABEL[s.gender]}` : ''}{s.age != null ? ` · ${s.age} yrs` : ''}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    {s.batchName}
                    <Typography variant="caption" display="block" color="text.secondary">{fmtDate(s.assessedOn)}</Typography>
                  </TableCell>
                  {r.parameters.map((p) => {
                    const c = cells.get(p.id);
                    return (
                      <TableCell key={p.id} align="center">
                        {!c || (c.value == null && !c.option) ? '-' : (
                          <Stack direction="row" spacing={0.75} justifyContent="center" alignItems="center">
                            <span>{reading(c.value, c.option)}</span>
                            {c.grade != null && <GradeBadge grade={c.grade} />}
                            {c.comment && (
                              <Tooltip title={c.comment}>
                                <ChatBubbleOutlineIcon tabIndex={0} aria-label={`Comment: ${c.comment}`} sx={{ fontSize: 16, color: BRAND.muted }} />
                              </Tooltip>
                            )}
                          </Stack>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
            <TableRow sx={{ bgcolor: '#F4F8FC' }}>
              <TableCell sx={{ pl: 3, fontWeight: 700, position: 'sticky', left: 0, bgcolor: '#F4F8FC' }}>Average</TableCell>
              <TableCell sx={{ color: BRAND.muted }}>{centerId || batchId || access.centerId ? 'Shown group' : 'All students'}</TableCell>
              {r.parameters.map((p) => (
                <TableCell key={p.id} align="center" sx={{ fontWeight: 700 }}>
                  {p.average == null ? '-' : (
                    <Stack direction="row" spacing={0.75} justifyContent="center" alignItems="center">
                      <span>{p.average}</span>
                      {p.averageGrade != null && (
                        <Typography component="span" variant="caption" color="text.secondary">grade {p.averageGrade}</Typography>
                      )}
                    </Stack>
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      )}
    </TableCard>
  );

  const rows = board.data?.entries.items ?? [];
  const leaderboard = (
    <TableCard
      toolbar={(
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} flexWrap="wrap" useFlexGap>
          <Pick label="Ranking" width={300} value={ranking} options={rankings} onChange={(v) => { setRanking(v); setRankPage(0); }} />
          {groupFilters}
          <Pick label="Gender" any="All" width={120} value={gender}
            options={(Object.keys(GENDER_LABEL) as Gender[]).map((g) => ({ value: g, label: GENDER_LABEL[g] }))}
            onChange={(v) => { setGender(v); setRankPage(0); }} />
          <Pick label="Age" any="All ages" width={120} value={ageBand} options={AGE_BANDS}
            onChange={(v) => { setAgeBand(v); setRankPage(0); }} />
        </Stack>
      )}
      footer={<SquarePagination page={rankPage} size={PAGE_SIZE} total={board.data?.entries.total ?? 0} onPage={setRankPage} />}
    >
      <Typography variant="body2" color="text.secondary" sx={{ px: 3, pb: 2 }}>
        {overall
          ? 'Each numeric, ranked result scores 100 for the best of the students shown and 0 for the last; the overall score is the average of a student’s results.'
          : parameter ? `${parameter.betterWhen === 'LOWER' ? 'Lower' : 'Higher'} is better${parameter.scoreType === 'DROPDOWN' ? ' (options count in their listed order)' : ''}. Equal results share a place.` : ''}
      </Typography>
      {board.isLoading ? <Loading />
        : board.isError ? <Alert severity="error" sx={{ m: 3 }}>{errorMessage(board.error)}</Alert>
        : !rows.length ? <EmptyState text="No students to rank here." icon={<EmojiEventsOutlinedIcon />} />
        : (
          <Table>
            <TableHead><TableRow>
              <TableCell sx={{ pl: 3, width: 80 }}>Rank</TableCell>
              <TableCell>Student</TableCell>
              <TableCell>Batch</TableCell>
              <TableCell>Gender / Age</TableCell>
              <TableCell align="center">{overall ? 'Overall score' : 'Result'}</TableCell>
              {overall && <TableCell align="center">Parameters</TableCell>}
              <TableCell align="center">{overall ? 'Average grade' : 'Grade'}</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {rows.map((x) => (
                <TableRow key={x.studentId} hover>
                  <TableCell sx={{ pl: 3 }}><Rank rank={x.rank} /></TableCell>
                  <TableCell data-primary>
                    <Typography variant="body2" fontWeight={500} component={RouterLink} to={`/org/${orgId}/students/${x.studentId}`}
                      sx={{ color: 'inherit', textDecoration: 'none', '&:hover': { color: BRAND.primary } }}>
                      {x.name}
                    </Typography>
                    <Typography variant="caption" display="block" color="text.secondary">ID {x.studentNo}</Typography>
                  </TableCell>
                  <TableCell>
                    {x.batchName}
                    <Typography variant="caption" display="block" color="text.secondary">{x.centerName}</Typography>
                  </TableCell>
                  <TableCell>{x.gender ? GENDER_LABEL[x.gender] : '-'}{x.age != null ? ` · ${x.age} yrs` : ''}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>
                    {overall ? x.score : reading(x.value, x.option, parameter?.unit && !x.option ? parameter.unit : undefined)}
                  </TableCell>
                  {overall && <TableCell align="center">{x.counted} of {board.data?.parameters}</TableCell>}
                  <TableCell align="center">
                    {overall ? (x.averageGrade ?? '-') : <GradeBadge grade={x.grade} />}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
    </TableCard>
  );

  const a = r.assessment;
  return (
    <>
      <Stack direction="row" spacing={1} alignItems="flex-start">
        {back}
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <PageHeader title={a.name} subtitle={`${fmtDate(a.startDate)} to ${fmtDate(a.endDate)} · ${a.tests.join(', ')}`}
            actions={(
              <>
                <PageTabs<View> value={view} onChange={(v) => setParams(v === 'report' ? {} : { view: v }, { replace: true })}
                  options={[{ value: 'report', label: 'Report' }, { value: 'leaderboard', label: 'Leaderboard' }]} />
                {view === 'report' && (
                  <HeaderButton icon={<FileUploadOutlinedIcon />} disabled={exportCsv.isPending || !r.students.total}
                    onClick={() => exportCsv.mutate()}>
                    Export
                  </HeaderButton>
                )}
              </>
            )} />
        </Box>
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      {view === 'report' ? reportTable : leaderboard}
    </>
  );
}
