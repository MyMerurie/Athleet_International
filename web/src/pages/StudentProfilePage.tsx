import { useState } from 'react';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert, Avatar, Box, Button, Chip, Grid2 as Grid, Link as MuiLink, Stack, TableBody, TableCell, TableHead, TableRow,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import { useQuery } from '@tanstack/react-query';
import { api, errorMessage } from '../api/client';
import type { Student, StudentProfile, StudentStatus } from '../api/types';
import { useOrg } from '../org/OrgContext';
import {
  EmptyState, HeaderButton, KeyValueList, PageHeader, Panel, SectionCard, StatusPill, TableCard, TypeChip, type Tone,
} from '../components/common';
import { Loading } from '../App';
import { StudentDialog } from './StudentDialog';
import { byWeekday } from '../components/options';
import { StudentMonthPanel } from './attendance/StudentMonthDialog';
import { StudentHistory, StudentInjuries, TagsDialog } from './StudentRecords';
import { IdCardDialog } from './StudentIdCard';
import { BRAND } from '../theme';
import { StudentPerformance } from './assessment/StudentPerformance';
import { StudentCompetitionsTab } from './competition/StudentCompetitions';
import { StudentRatingTab } from './competition/StudentRating';
import { Table } from '../components/Table';
import { PageTabs } from '../components/PageTabs';

const TABS = ['DETAILS', 'CONTACTS', 'TRAINING', 'ATTENDANCE', 'PERFORMANCE', 'COMPETITIONS', 'RATING', 'INJURIES', 'HISTORY'] as const;
type ProfileTab = (typeof TABS)[number];

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const phone = (code?: string, mobile?: string) => (mobile ? `${code ?? ''} ${mobile}`.trim() : undefined);

/** A social media handle: full https links open in a new tab, user names are shown as typed. */
const social = (value?: string) => (value?.startsWith('https://')
  ? <MuiLink href={value} target="_blank" rel="noopener noreferrer">{value}</MuiLink>
  : value);

export const STATUS_TONE: Record<StudentStatus, Tone> = { ACTIVE: 'green', SUBMITTED: 'blue', INACTIVE: 'grey', DEREGISTERED: 'red' };

function Details({ s, centerLabel }: { s: Student; centerLabel: string }) {
  const { fmtDate, access } = useOrg();
  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, md: 6 }}>
        <SectionCard title="Personal Details">
          <KeyValueList rows={[
            { label: 'Student ID', value: s.studentNo },
            { label: 'Unique ID', value: s.uniqueId },
            { label: 'Gender', value: titleCase(s.gender) },
            { label: 'Date of Birth', value: fmtDate(s.dateOfBirth) },
            { label: 'Age', value: s.age != null ? `${s.age} Years` : undefined },
            { label: 'Blood Group', value: s.bloodGroup },
            { label: 'Dominant Side', value: s.dominantSide && titleCase(s.dominantSide) },
            { label: 'Kit Size', value: s.kitSize },
          ]} />
        </SectionCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <Stack spacing={3} sx={{ height: '100%' }}>
          <SectionCard title="Academy" sx={{ height: 'auto' }}>
            <KeyValueList rows={[
              { label: centerLabel, value: s.center.name },
              { label: 'Batch', value: s.batches.map((b) => b.name).join(', ') },
            ]} />
          </SectionCard>
          <SectionCard title="Address & School" sx={{ height: 'auto', flexGrow: 1 }}>
            <KeyValueList rows={[
              { label: 'Address', value: s.address },
              { label: 'City / State / Country', value: [s.city, s.state, s.country].filter(Boolean).join(', ') },
              { label: 'Pin Code', value: s.pinCode },
              { label: 'School Name', value: s.schoolName },
              { label: 'School Address', value: s.schoolAddress },
              { label: 'Grade', value: s.grade },
            ]} />
          </SectionCard>
        </Stack>
      </Grid>
      {access.settings.socialMediaHandles && (
        <Grid size={12}>
          <SectionCard title="Social Media">
            <KeyValueList rows={[
              { label: 'Instagram', value: social(s.instagram) },
              { label: 'Facebook', value: social(s.facebook) },
              { label: 'LinkedIn', value: social(s.linkedin) },
            ]} />
          </SectionCard>
        </Grid>
      )}
      <Grid size={12}>
        <SectionCard title="Medical Condition">
          <Typography sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: s.medicalCondition ? 'text.primary' : 'text.secondary' }}>
            {s.medicalCondition || 'None recorded.'}
          </Typography>
        </SectionCard>
      </Grid>
    </Grid>
  );
}

function Contacts({ s }: { s: Student }) {
  return (
    <TableCard toolbarLeft={<Typography sx={{ fontSize: 18, fontWeight: 700 }}>Contacts</Typography>}>
      <Table>
        <TableHead>
          <TableRow><TableCell sx={{ pl: 3 }}>Contact</TableCell><TableCell>Relationship</TableCell><TableCell>Mobile</TableCell><TableCell>Email</TableCell></TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell sx={{ pl: 3 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <span>{s.firstName} {s.lastName ?? ''}</span>
                <TypeChip label="Primary" tone="blue" />
              </Stack>
            </TableCell>
            <TableCell>Self</TableCell>
            <TableCell>{phone(s.countryCode, s.mobile) ?? '-'}</TableCell>
            <TableCell sx={{ wordBreak: 'break-all' }}>{s.email ?? '-'}</TableCell>
          </TableRow>
          {s.contacts.map((c, i) => (
            <TableRow key={i}>
              <TableCell sx={{ pl: 3 }}>{c.name}</TableCell>
              <TableCell>{c.relationship ?? '-'}</TableCell>
              <TableCell>{phone(c.countryCode, c.mobile)}</TableCell>
              <TableCell sx={{ wordBreak: 'break-all' }}>{c.email ?? '-'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!s.contacts.length && <EmptyState text="No secondary contacts added." />}
    </TableCard>
  );
}

function Training({ days }: { days: StudentProfile['trainingDays'] }) {
  return (
    <TableCard toolbarLeft={<Typography sx={{ fontSize: 18, fontWeight: 700 }}>Training Schedule</Typography>}>
      {!days.length ? <EmptyState text="No training days scheduled for this student's batches." /> : (
        <Table>
          <TableHead><TableRow><TableCell sx={{ pl: 3 }}>Day</TableCell><TableCell>Timing</TableCell><TableCell>Batch</TableCell></TableRow></TableHead>
          <TableBody>
            {byWeekday(days, (d) => d.day).map((d, i) => (
              <TableRow key={`${d.batch.id}-${d.day}-${i}`} hover>
                <TableCell sx={{ pl: 3 }}>{titleCase(d.day)}</TableCell>
                <TableCell>{d.startTime.slice(0, 5)} – {d.endTime.slice(0, 5)}</TableCell>
                <TableCell sx={{ color: BRAND.primary }}>{d.batch.name}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </TableCard>
  );
}

export function StudentProfilePage() {
  const { orgId, can, centerLabel } = useOrg();
  const { studentId = '' } = useParams();
  const manage = can('STUDENT', 'MANAGE');
  // The tab lives in the URL (?tab=injuries) so the Students row menu can open the profile on a given tab.
  const [params, setParams] = useSearchParams();
  const wanted = TABS.find((t) => t.toLowerCase() === params.get('tab'));
  const setTab = (t: ProfileTab) => setParams(t === 'DETAILS' ? {} : { tab: t.toLowerCase() }, { replace: true });
  const [editing, setEditing] = useState(false);
  const [tagging, setTagging] = useState(false);
  const [card, setCard] = useState(false);
  const q = useQuery({
    queryKey: ['students', orgId, 'profile', studentId],
    queryFn: () => api.get<StudentProfile>(`/orgs/${orgId}/students/${studentId}/profile`),
    retry: false,
  });
  const back = (
    <Button component={RouterLink} to={`/org/${orgId}/students`} startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>Students</Button>
  );

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) {
    return (
      <>
        {back}
        <PageHeader title="Student" />
        <Alert severity="error">{errorMessage(q.error)}</Alert>
      </>
    );
  }
  const { student: s, trainingDays } = q.data;
  const tabs = TABS.filter((t) => (t !== 'ATTENDANCE' || can('ATTENDANCE')) && (t !== 'PERFORMANCE' || can('ASSESSMENT')));
  const tab: ProfileTab = wanted && tabs.includes(wanted) ? wanted : 'DETAILS';
  const editable = manage && s.status !== 'DEREGISTERED';
  const name = `${s.firstName} ${s.lastName ?? ''}`.trim();

  return (
    <>
      {back}
      <PageHeader title="Student Profile" subtitle="Details, contacts, training, attendance and records" />
      <Panel sx={{ p: 3, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems={{ md: 'center' }}>
          <Avatar sx={{ width: 80, height: 80, fontSize: 32, fontWeight: 700, bgcolor: BRAND.primary }}>{s.firstName[0]?.toUpperCase()}</Avatar>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography sx={{ fontSize: 24, fontWeight: 700 }}>{name}</Typography>
              <StatusPill label={titleCase(s.status)} tone={STATUS_TONE[s.status]} />
            </Stack>
            <Typography sx={{ color: BRAND.primary, mt: 0.5 }}>
              ID {s.studentNo} · {s.center.name}{s.batches.length ? ` · ${s.batches.map((b) => b.name).join(', ')}` : ''}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} alignItems="center" flexWrap="wrap" useFlexGap>
              {s.tags.map((t) => <Chip key={t} size="small" label={t} sx={{ bgcolor: '#FFF1E2', color: BRAND.orange }} />)}
              {editable && (
                <Button size="small" startIcon={<LocalOfferOutlinedIcon />} onClick={() => setTagging(true)}>
                  {s.tags.length ? 'Edit tags' : 'Add tags'}
                </Button>
              )}
            </Stack>
          </Box>
          <Stack direction="row" spacing={1.5}>
            <HeaderButton icon={<BadgeOutlinedIcon />} onClick={() => setCard(true)}>ID Card</HeaderButton>
            {editable && <Button variant="contained" startIcon={<EditOutlinedIcon />} onClick={() => setEditing(true)}>Edit</Button>}
          </Stack>
        </Stack>
      </Panel>

      <Box sx={{ mb: 3, overflowX: 'auto' }}>
        <PageTabs value={tab} onChange={setTab} options={tabs.map((t) => ({ value: t, label: titleCase(t) }))} />
      </Box>

      {tab === 'DETAILS' && <Details s={s} centerLabel={centerLabel} />}
      {tab === 'CONTACTS' && <Contacts s={s} />}
      {tab === 'TRAINING' && <Training days={trainingDays} />}
      {tab === 'ATTENDANCE' && <SectionCard title="Attendance"><StudentMonthPanel studentId={s.id} /></SectionCard>}
      {tab === 'PERFORMANCE' && <StudentPerformance studentId={s.id} />}
      {tab === 'COMPETITIONS' && <StudentCompetitionsTab studentId={s.id} manage={editable} />}
      {tab === 'RATING' && <StudentRatingTab studentId={s.id} name={name} manage={editable} />}
      {tab === 'INJURIES' && <StudentInjuries studentId={s.id} manage={editable} />}
      {tab === 'HISTORY' && <StudentHistory studentId={s.id} />}

      <IdCardDialog student={card ? s : null} onClose={() => setCard(false)} />
      {manage && <StudentDialog open={editing} student={s} onClose={() => setEditing(false)} />}
      {manage && <TagsDialog student={tagging ? s : null} onClose={() => setTagging(false)} />}
    </>
  );
}
