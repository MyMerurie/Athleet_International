import type { AppModule } from '../../api/types';

/** A filter a table report offers; each maps to a query parameter of the report endpoint. */
export type FilterKey = 'class' | 'batch' | 'range' | 'reason' | 'kitSize' | 'tag' | 'channel' | 'scope' | 'batchStatus'
  | 'shiftStatus' | 'planStatus' | 'staff' | 'audience' | 'role' | 'loggedIn';

export interface ReportInfo {
  slug: string;
  /** The row on the Reports page. */
  label: string;
  /** Besides REPORTS, the report needs view access to one of these (all of them with needsAll). */
  modules?: AppModule[];
  needsAll?: boolean;
  /** Nothing records this data yet. */
  soon?: boolean;
  /** Set for the table reports. */
  table?: {
    title: string; subtitle: string; search: string; filters: FilterKey[];
    /** For roles without Staff: View, whose report holds less. */
    subtitleWithoutStaff?: string;
  };
}

export interface ReportGroup {
  key: 'student' | 'attendance' | 'performance';
  title: string;
  text: string;
  reports: ReportInfo[];
}

export const REPORT_GROUPS: ReportGroup[] = [
  {
    key: 'student', title: 'Student Reports', text: 'View & download student-related reports',
    reports: [
      {
        slug: 'deregistered-students', label: 'Deregistered Student', modules: ['STUDENT'],
        table: { title: 'Deregistered Student', subtitle: 'Students who have left, with the reason and date', search: 'Search student', filters: ['class', 'batch', 'range', 'reason'] },
      },
      {
        slug: 'login-status', label: 'User Login Stats Report', modules: ['STUDENT', 'STAFF'],
        table: { title: 'User Login Status Report', subtitle: 'View login activity and status of students and staff', subtitleWithoutStaff: 'View login activity and status of students', search: 'Search', filters: ['class', 'audience', 'role', 'loggedIn'] },
      },
      {
        slug: 'kit-size', label: 'Kit Size Report', modules: ['STUDENT'],
        table: { title: 'Kit Size Report', subtitle: 'Kit sizes of active students', search: 'Search student', filters: ['class', 'batch', 'kitSize'] },
      },
      { slug: 'student-referral', label: 'Student Referral Report', soon: true },
      { slug: 'renewal', label: 'Renewal Report', soon: true },
      {
        slug: 'communication-history', label: 'Communication History Report', modules: ['MESSAGING'],
        table: { title: 'Communication History Report', subtitle: 'Messages sent to the academy, classes, batches and people', subtitleWithoutStaff: 'Messages you have sent', search: 'Search subject or recipient', filters: ['channel', 'scope', 'range'] },
      },
      { slug: 'survey', label: 'Survey Report', soon: true },
      {
        slug: 'batch-allocation', label: 'Batch Allocation Report', modules: ['STUDENT'],
        table: { title: 'Batch Allocation Report', subtitle: 'Training times, coaches and students of each batch', search: 'Search batch', filters: ['class', 'batchStatus'] },
      },
    ],
  },
  {
    key: 'attendance', title: 'Attendance Reports', text: 'Track and analyse attendance reports',
    reports: [
      { slug: 'attendance-tracker', label: 'Attendance Tracker', modules: ['ATTENDANCE'] },
      {
        slug: 'in-out', label: 'In/Out Report', modules: ['ATTENDANCE', 'STAFF'], needsAll: true,
        table: { title: 'In/Out Report', subtitle: 'When staff punched in and out', search: 'Search staff', filters: ['class', 'staff', 'shiftStatus', 'range'] },
      },
      { slug: 'session-tracker', label: 'Session Tracker', soon: true },
      { slug: 'student-session', label: 'Student Session Report', soon: true },
      { slug: 'session-insight', label: 'Session Insight Report', soon: true },
    ],
  },
  {
    key: 'performance', title: 'Performance Reports', text: "Analyse student's performance and reports",
    reports: [
      {
        slug: 'student-tags', label: 'Student Tags Report', modules: ['STUDENT'],
        table: { title: 'Student Tags Report', subtitle: 'Active students by the tags on their profile', search: 'Search student', filters: ['class', 'batch', 'tag'] },
      },
      {
        slug: 'activity-status', label: 'Activity Status Report', modules: ['COACHING_DRILLS'],
        table: { title: 'Activity Status Report', subtitle: 'Lesson plans and whether they are published', search: 'Search lesson plan', filters: ['class', 'batch', 'planStatus', 'range'] },
      },
      { slug: 'compliance-tracking', label: 'Compliance Tracking', soon: true },
      { slug: 'athlete-daily-activities', label: 'Athlete Daily Activities', soon: true },
      // Not on the design: the assessment reports already live under Reports, so they are linked from here too.
      { slug: 'assessments', label: 'Assessment Reports', modules: ['ASSESSMENT'] },
    ],
  },
];

export const findReport = (slug: string) => REPORT_GROUPS.flatMap((g) => g.reports).find((r) => r.slug === slug);
