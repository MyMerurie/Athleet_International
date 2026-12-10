export type AppModule =
  | 'DASHBOARD' | 'STUDENT' | 'CENTER' | 'ROLE' | 'STAFF' | 'REPORTS' | 'REQUEST' | 'EXPENSE'
  | 'MESSAGING' | 'POSTS' | 'ASSESSMENT' | 'COACHING_DRILLS' | 'SETTINGS' | 'ATTENDANCE' | 'ATTENDANCE_APPROVAL' | 'FEES';
export type AccessLevel = 'NONE' | 'VIEW' | 'MANAGE';
export type RoleType = 'HEAD_OFFICE' | 'CLUSTER' | 'CENTER' | 'STUDENT';
export type ActiveStatus = 'ACTIVE' | 'INACTIVE';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type StudentStatus = 'ACTIVE' | 'SUBMITTED' | 'INACTIVE' | 'DEREGISTERED';
export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export const MODULES: { key: AppModule; label: string }[] = [
  { key: 'DASHBOARD', label: 'Dashboard' },
  { key: 'STUDENT', label: 'Student' },
  { key: 'ATTENDANCE', label: 'Attendance (mark)' },
  { key: 'ATTENDANCE_APPROVAL', label: 'Attendance (approve)' },
  { key: 'CENTER', label: 'Class' },
  { key: 'ROLE', label: 'Roles' },
  { key: 'STAFF', label: 'Staff' },
  { key: 'REPORTS', label: 'Reports' },
  { key: 'REQUEST', label: 'Request' },
  { key: 'EXPENSE', label: 'Expense' },
  { key: 'MESSAGING', label: 'Messaging' },
  { key: 'POSTS', label: 'Posts' },
  { key: 'ASSESSMENT', label: 'Assessment' },
  { key: 'COACHING_DRILLS', label: 'Coaching Drills' },
  { key: 'FEES', label: 'Fees' },
  { key: 'SETTINGS', label: 'Settings' },
];

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}

export interface Me {
  id: string;
  firstName: string;
  lastName?: string;
  email?: string;
  platformAdmin: boolean;
  /** The newest release notes this person has closed. */
  lastSeenRelease?: string;
}

export interface TokenResponse {
  accessToken: string;
  expiresIn: number;
  user: Me;
}

export interface AccessibleOrganization {
  id: string;
  name: string;
  city?: string;
  country?: string;
  primary: boolean;
  affiliates?: AccessibleOrganization[];
}

export interface Organization {
  id: string;
  parentId?: string;
  name: string;
  city?: string;
  state?: string;
  country?: string;
  address?: string;
  email?: string;
  phone?: string;
  sport?: string;
  status: string;
  centerLabel: string;
  currency: string;
  dateFormat: string;
}

export interface MyAccess {
  organization: Organization;
  permissions: Partial<Record<AppModule, AccessLevel>>;
  /** The one class this user is fixed to (a class role, or a cluster role with a single class). */
  centerId?: string;
  /** The only classes this user may see; absent for head office (every class). */
  centerIds?: string[];
  affiliateCount: number;
  settings: AcademySettings;
}

export type AcademyWidget = 'HEADCOUNT' | 'UTILIZATION' | 'ATTENDANCE' | 'PERFORMANCE';
export type StudentWidget = 'ATTENDANCE' | 'PERFORMANCE' | 'COMPETITIONS' | 'RATINGS' | 'POSTS' | 'MESSAGES';
export type FontFamily = 'ROBOTO' | 'INTER' | 'POPPINS' | 'OPEN_SANS' | 'ARIAL' | 'GEORGIA';

/** Branding colours (#RRGGBB) and font. A missing value means "as designed". */
export interface BrandTheme {
  fontFamily?: FontFamily;
  pageBackground?: string;
  pageText?: string;
  headerBackground?: string;
  headerText?: string;
  cardHeaderBackground?: string;
  cardHeaderText?: string;
  buttonBackground?: string;
  buttonText?: string;
  tabUnderline?: string;
  navHeaderBackground?: string;
  navHeaderText?: string;
  navHeaderMenu?: string;
  navBackground?: string;
  registrationBackground?: string;
  registrationText?: string;
  registrationHint?: string;
}

export interface AcademySettings {
  socialMediaHandles: boolean;
  academyWidgets: AcademyWidget[];
  studentWidgets: StudentWidget[];
  theme: BrandTheme;
}

export interface AppLinks {
  playStoreUrl?: string;
  appStoreUrl?: string;
}

export interface TermsDraft {
  body: string;
  version: number;
  updatedAt: string;
}

export interface TermsVersionSummary {
  id: string;
  versionNo: number;
  publishedAt: string;
  publishedBy?: string;
  accepted: number;
}

export interface TermsOverview {
  draft?: TermsDraft;
  versions: TermsVersionSummary[];
}

export interface TermsVersion {
  id: string;
  versionNo: number;
  body: string;
  publishedAt: string;
}

export interface TermsAcceptanceRow {
  name: string;
  email?: string;
  acceptedAt: string;
}

export interface RoleSummary {
  id: string;
  name: string;
  roleType: RoleType;
  systemRole: boolean;
}

export interface Role extends RoleSummary {
  permissions: Partial<Record<AppModule, AccessLevel>>;
}

export interface Staff {
  membershipId: string;
  userId: string;
  firstName: string;
  lastName?: string;
  email?: string;
  countryCode?: string;
  mobile?: string;
  roleId: string;
  roleName: string;
  roleType: RoleType;
  centerId?: string;
  /** The classes of a cluster role. */
  centerIds?: string[];
  status: 'ACTIVE' | 'DEREGISTERED';
  dateOfJoining?: string;
  qualifications?: string;
  profile?: string;
  passwordSet: boolean;
}

export interface Option {
  id: string;
  name: string;
  parentId?: string;
}

export interface CenterSummary {
  id: string;
  name: string;
  status: ActiveStatus;
  city?: string;
  country?: string;
  batches: number;
  students: number;
  capacity: number;
}

export interface Center {
  id: string;
  name: string;
  code?: string;
  contactName?: string;
  contactCountryCode?: string;
  contactPhone?: string;
  contactEmail?: string;
  sport?: string;
  facilityType?: string;
  facilityCount?: number;
  status: ActiveStatus;
  country?: string;
  state?: string;
  city?: string;
  address1?: string;
  address2?: string;
  zipcode?: string;
  latitude?: number;
  longitude?: number;
  geofenceRadiusM: number;
}

export interface Slot {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}

export interface Batch {
  id: string;
  centerId: string;
  name: string;
  startDate?: string;
  endDate?: string;
  slots: Slot[];
  coaches: { userId: string; name: string }[];
  capacity: number;
  status: ActiveStatus;
  description?: string;
  students: number;
}

export interface NamedRef {
  id: string;
  name: string;
}

export interface StudentSummary {
  id: string;
  studentNo: number;
  firstName: string;
  lastName?: string;
  center: NamedRef;
  batches: NamedRef[];
  age?: number;
  grade?: string;
  email?: string;
  status: StudentStatus;
}

export interface Student {
  id: string;
  studentNo: number;
  center: NamedRef;
  batches: NamedRef[];
  firstName: string;
  lastName?: string;
  email?: string;
  gender: Gender;
  dateOfBirth: string;
  age?: number;
  countryCode?: string;
  mobile?: string;
  uniqueId?: string;
  bloodGroup?: string;
  country?: string;
  state?: string;
  city?: string;
  address?: string;
  pinCode?: string;
  schoolName?: string;
  schoolAddress?: string;
  grade?: string;
  dominantSide?: 'LEFT' | 'RIGHT' | 'BOTH';
  medicalCondition?: string;
  kitSize?: string;
  instagram?: string;
  facebook?: string;
  linkedin?: string;
  contacts: StudentContact[];
  tags: string[];
  status: StudentStatus;
}

export type BulkAction = 'DEACTIVATE' | 'ACTIVATE' | 'DEREGISTER';

export interface ImportError {
  row: number;
  column: string;
  message: string;
}

export interface ImportResult {
  dryRun: boolean;
  rows: number;
  imported: number;
  errorsTruncated: boolean;
  errors: ImportError[];
}

export interface StudentConfig {
  uniqueIdAuto: boolean;
  uniqueIdPrefix: string;
}

export interface TransferTarget {
  id: string;
  name: string;
  centers: { id: string; name: string; batches: NamedRef[] }[];
}

export type InjurySeverity = 'MINOR' | 'MODERATE' | 'SEVERE';

export interface Injury {
  id: string;
  injuryDate: string;
  bodyPart: string;
  severity: InjurySeverity;
  description?: string;
  recoveredOn?: string;
}

export type HistoryEventType =
  | 'REGISTERED' | 'APPROVED' | 'PLACEMENT_CHANGED' | 'TRANSFERRED' | 'DEACTIVATED' | 'REACTIVATED' | 'DEREGISTERED';

export interface HistoryEvent {
  id: string;
  eventType: HistoryEventType;
  occurredAt: string;
  actorName?: string;
  fromAcademy?: string;
  toAcademy?: string;
  fromCenter?: string;
  toCenter?: string;
  fromBatches?: string;
  toBatches?: string;
}

export interface StudentContact {
  name: string;
  relationship?: string;
  countryCode?: string;
  mobile: string;
  email?: string;
}

export interface TrainingDay {
  batch: NamedRef;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
}

export interface StudentProfile {
  student: Student;
  trainingDays: TrainingDay[];
}

export interface HeadcountRow {
  id: string;
  name: string;
  male: number;
  female: number;
  other: number;
  total: number;
}

export interface UtilizationRow {
  id: string;
  name: string;
  students: number;
  capacity: number;
  utilization: number;
}

export interface GeneralDashboard {
  totalStudents: number;
  totalCenters: number;
  totalBatches: number;
  totalCapacity: number;
  male: number;
  female: number;
  other: number;
  ageBuckets: Record<string, number>;
  groupedBy: 'ACADEMY' | 'CENTER';
  headcount: HeadcountRow[];
  utilization: UtilizationRow[];
}

// ---- attendance ----

export type SessionStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'RESUBMITTED';
export type MarkStatus = 'PRESENT' | 'ABSENT';

export interface AttendanceConfig {
  selfieRequired: boolean;
  tasksOnOut: boolean;
  showDeviceInfo: boolean;
  allowDateOverride: boolean;
  maxBackDays: number;
  maxForwardDays: number;
}

export interface SessionBatch {
  batchId: string;
  batchName: string;
  centerId: string;
  centerName: string;
  sessionId?: string;
  status?: SessionStatus;
  present: number;
  absent: number;
  total: number;
}

export interface SessionMark {
  studentId: string;
  studentNo: number;
  studentName: string;
  status?: MarkStatus;
  remark?: string;
}

export interface SessionDetail {
  id?: string;
  version?: number;
  centerId: string;
  batchId: string;
  batchName: string;
  date: string;
  status?: SessionStatus;
  reviewReason?: string;
  editable: boolean;
  canSubmit: boolean;
  canReview: boolean;
  needsPunchIn: boolean;
  marks: SessionMark[];
}

export interface SessionSummary {
  id: string;
  version: number;
  centerId: string;
  centerName: string;
  batchId: string;
  batchName: string;
  date: string;
  status: SessionStatus;
  present: number;
  absent: number;
  unmarked: number;
}

export interface Shift {
  id: string;
  version: number;
  userId: string;
  staffName: string;
  centerId?: string;
  centerName?: string;
  batchId?: string;
  batchName?: string;
  workDate: string;
  inAt: string;
  outAt?: string;
  source: string;
  inDistanceM?: number;
  inOutsideGeofence?: boolean;
  outDistanceM?: number;
  outOutsideGeofence?: boolean;
  hasInSelfie: boolean;
  hasOutSelfie: boolean;
  tasks?: string;
  deviceId?: string;
  phoneType?: string;
  corrected: boolean;
}

export interface ShiftDetail {
  shift: Shift;
  inSelfieUrl?: string;
  outSelfieUrl?: string;
  correctionReason?: string;
}

export interface MyDay {
  date: string;
  config: AttendanceConfig;
  openShift?: Shift;
  shifts: Shift[];
}

export interface LiveStaffRow {
  userId: string;
  name: string;
  status: 'IN' | 'OUT' | 'NOT_IN';
  inAt?: string;
  outAt?: string;
  batchName?: string;
  outsideGeofence?: boolean;
  deviceId?: string;
  phoneType?: string;
}

export interface LiveSessionRow {
  batchId: string;
  batchName: string;
  coaches: string[];
  status?: SessionStatus;
  present: number;
  absent: number;
  total: number;
  staffOnGround: boolean;
}

export interface LiveGroup {
  id: string;
  name: string;
  staff: LiveStaffRow[];
  sessions: LiveSessionRow[];
}

export interface LiveAttendance {
  date: string;
  groupedBy: string;
  groups: LiveGroup[];
}

export interface TrackerCell {
  date: string;
  code?: string;
  pending: boolean;
  inAt?: string;
  outAt?: string;
  outsideGeofence?: boolean;
}

export interface TrackerRow {
  id: string;
  name: string;
  subtitle?: string;
  cells: TrackerCell[];
  present: number;
  absent: number;
  percent: number;
}

export interface TrackerGrid {
  type: 'STAFF' | 'STUDENT';
  from: string;
  to: string;
  days: string[];
  rows: TrackerRow[];
  page: number;
  size: number;
  total: number;
}

export interface StudentDay {
  date: string;
  batchName: string;
  status?: MarkStatus;
  sessionStatus?: SessionStatus;
}

export interface StudentMonth {
  studentId: string;
  studentName: string;
  month: string;
  present: number;
  absent: number;
  percent: number;
  days: StudentDay[];
}

export interface FileResponse {
  id: string;
}

export type MessageChannel = 'EMAIL' | 'SMS';

export interface NotificationSetting {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  messageText: string;
}

export type PostStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type AudienceScope = 'ACADEMY' | 'CENTER' | 'BATCH';
export type RsvpResponse = 'GOING' | 'MAYBE' | 'NOT_GOING';

export interface RsvpCounts {
  going: number;
  maybe: number;
  notGoing: number;
}

export interface RsvpAttendee {
  userId: string;
  userName: string;
  response: RsvpResponse;
  respondedAt: string;
}

export interface PostSummary {
  id: string;
  title: string;
  content: string;
  authorName: string;
  postedDate: string;
  status: PostStatus;
  audienceScope: AudienceScope;
  audienceTargetId?: string;
  audienceLabel: string;
  mediaFileId?: string;
  mediaDownloadUrl?: string;
  mediaUrl?: string;
  rsvpEnabled: boolean;
  rsvpCounts: RsvpCounts;
  myRsvp?: RsvpResponse;
  canManage: boolean;
  createdAt: string;
}

export interface PostDetail {
  post: PostSummary;
  attendees: RsvpAttendee[];
}

export type RecipientScope = 'ACADEMY' | 'CENTER' | 'BATCH' | 'STUDENT_STAFF';
export type DeliveryStatus = 'LOGGED' | 'SENT' | 'FAILED';

export interface MessageTemplate {
  id: string;
  name: string;
  channel: MessageChannel;
  subject?: string;
  body: string;
  active: boolean;
  canDelete: boolean;
}

export interface MessageCampaign {
  id: string;
  senderName: string;
  recipientScope: RecipientScope;
  targetLabel: string;
  channel: MessageChannel;
  subject?: string;
  body: string;
  recipientCount: number;
  status: DeliveryStatus;
  sentAt: string;
}

export interface InboxMessage {
  id: string;
  campaignId: string;
  senderName: string;
  channel: MessageChannel;
  subject?: string;
  body: string;
  deliveryStatus: DeliveryStatus;
  sentAt: string;
  readAt?: string;
}

export interface FileUploadResponse {
  id: string;
  contentType: string;
  sizeBytes: number;
}

// ---- fees ----

export type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL' | 'ONE_TIME' | 'SESSION_PACK';
export type AssignmentStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
export type OrderType = 'FEE_INVOICE' | 'SALES_ORDER';
export type InvoiceStatus = 'DUE' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'WAIVED' | 'WRITTEN_OFF' | 'CANCELLED' | 'REFUNDED';
export type PaymentMode = 'ONLINE_RAZORPAY' | 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CARD' | 'CHEQUE';
export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
export type ChequeStatus = 'PENDING' | 'DEPOSITED' | 'CLEARED' | 'BOUNCED' | 'CANCELLED';

export interface FeeSettings {
  onlinePaymentsEnabled: boolean;
  partialPaymentsAllowed: boolean;
  taxEnabled: boolean;
  taxName: string;
  taxPercent: number;
  taxInclusive: boolean;
  gstin?: string;
  invoicePrefix: string;
  receiptPrefix: string;
  revenueSharePercent: number;
  paymentProvider: string;
}

export interface FeePlan {
  id: string;
  name: string;
  description?: string;
  billingCycle: BillingCycle;
  amount: number;
  sessionCount?: number;
  currency: string;
  taxApplicable: boolean;
  active: boolean;
}

export interface StudentFeeAssignment {
  id: string;
  studentId: string;
  studentName: string;
  centerId: string;
  feePlanId: string;
  feePlanName: string;
  billingCycle: BillingCycle;
  startDate: string;
  nextDueDate: string;
  totalSessions?: number;
  usedSessions: number;
  remainingSessions?: number;
  emiInstallments: number;
  customAmount?: number;
  status: AssignmentStatus;
}

export interface FeeInvoice {
  id: string;
  studentId: string;
  studentName: string;
  studentNo: number;
  centerId: string;
  centerName: string;
  assignmentId?: string;
  invoiceNumber: string;
  financialYear: string;
  orderType: OrderType;
  description: string;
  baseAmount: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  waivedAmount: number;
  balanceDue: number;
  dueDate: string;
  extendedDueDate?: string;
  extensionReason?: string;
  exemptionReason?: string;
  writeOffReason?: string;
  installmentNo: number;
  installmentTotal: number;
  status: InvoiceStatus;
  createdAt: string;
}

export interface FeePayment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  centerId: string;
  receiptNumber?: string;
  amount: number;
  paymentMode: PaymentMode;
  status: PaymentStatus;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  paymentLinkUrl?: string;
  referenceNo?: string;
  paidAt?: string;
  notes?: string;
  createdAt: string;
}

export interface OnlineOrderResponse {
  paymentId: string;
  orderId: string;
  paymentLinkUrl?: string;
  keyId?: string;
  amount: number;
  currency: string;
  provider: string;
}

export interface FeeReceipt {
  paymentId: string;
  receiptNumber: string;
  invoiceNumber: string;
  financialYear: string;
  organizationName: string;
  gstin?: string;
  studentName: string;
  studentNo: number;
  centerName: string;
  description: string;
  baseAmount: number;
  discountAmount: number;
  taxAmount: number;
  totalInvoiceAmount: number;
  amountPaid: number;
  paymentMode: PaymentMode;
  referenceNo?: string;
  paidAt: string;
}

export interface FeeCheque {
  id: string;
  paymentId: string;
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  centerId: string;
  chequeNumber: string;
  bankName: string;
  branchName?: string;
  chequeDate: string;
  amount: number;
  status: ChequeStatus;
  clearedAt?: string;
  bounceReason?: string;
}

export interface FeeSummaryReport {
  totalInvoiced: number;
  totalCollected: number;
  totalWaived: number;
  totalWrittenOff: number;
  totalOutstanding: number;
  totalTaxCollected: number;
  revenueShareAmount: number;
  pendingChequesCount: number;
  pendingChequesAmount: number;
}

export type ExpenseStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Expense {
  id: string;
  organizationId: string;
  centerId?: string;
  centerName?: string;
  staffUserId: string;
  staffName: string;
  expenseDate: string;
  title: string;
  category: string;
  amount: number;
  description?: string;
  receiptFileId?: string;
  receiptUrl?: string;
  status: ExpenseStatus;
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt: string;
  canEdit: boolean;
  canApprove: boolean;
}

export interface ExpenseSummary {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  pendingAmount: number;
  approvedAmount: number;
  rejectedAmount: number;
}

export interface ExpenseListResponse {
  page: Page<Expense>;
  summary: ExpenseSummary;
}

export interface StaffOption {
  id: string;
  name: string;
}

export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type DeleteTargetType = 'STUDENT' | 'CENTER' | 'BATCH';

export interface DeleteRequestItem {
  id: string;
  organizationId: string;
  centerId?: string;
  centerName?: string;
  targetType: DeleteTargetType;
  targetId: string;
  targetLabel: string;
  reason: string;
  requestedByUserId: string;
  requestedByName: string;
  status: RequestStatus;
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
  canApprove: boolean;
}

export interface TargetOption {
  id: string;
  label: string;
}

export interface ItemRequestLine {
  id: string;
  item: string;
  size?: string;
  qty: number;
  desc?: string;
}

export interface ItemRequestItem {
  id: string;
  organizationId: string;
  centerId?: string;
  centerName?: string;
  requestFor: string;
  notes?: string;
  items: ItemRequestLine[];
  requestedByUserId: string;
  requestedByName: string;
  status: RequestStatus;
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
  canApprove: boolean;
}

export type TestStatus = 'ACTIVE' | 'INACTIVE';
export type ScoreType = 'NUMERIC' | 'DROPDOWN';
export type CommentRule = 'OPTIONAL' | 'MANDATORY';
export type BetterWhen = 'HIGHER' | 'LOWER' | 'NOT_RANKED';

export interface AssessmentTestSummary {
  id: string;
  name: string;
  description?: string;
  status: TestStatus;
  parameterCount: number;
}

export interface AssessmentParameter {
  id: string;
  name: string;
  area: string;
  description?: string;
  unit?: string;
  scoreType: ScoreType;
  commentRule: CommentRule;
  betterWhen: BetterWhen;
  options: string[];
}

export interface AssessmentTestDetail {
  id: string;
  name: string;
  description?: string;
  status: TestStatus;
  parameters: AssessmentParameter[];
}

export type AssessmentFrequency = 'ONE_TIME';
export type ScoringStatus = 'DRAFT' | 'COMPLETED';
export type Trend = 'BETTER' | 'WORSE' | 'SAME';

export interface NamedItem {
  id: string;
  name: string;
}

export interface AssessmentSummary {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  frequency: AssessmentFrequency;
  tests: string[];
  batches: number;
  batchesCompleted: number;
  students: number;
  studentsAssessed: number;
  canEdit: boolean;
}

export interface AssessmentBatchProgress {
  batchId: string;
  batchName: string;
  centerId: string;
  centerName: string;
  status: ScoringStatus;
  started: boolean;
  assessedOn?: string;
  students: number;
  studentsAssessed: number;
}

export interface AssessmentDetail {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  frequency: AssessmentFrequency;
  tests: NamedItem[];
  batches: AssessmentBatchProgress[];
  staff: NamedItem[];
  /** Each player counted once, even one who is in two batches. */
  students: number;
  studentsAssessed: number;
  canEdit: boolean;
  hasScores: boolean;
}

export interface AssessmentSetupOptions {
  tests: { id: string; name: string; parameterCount: number }[];
  classes: { id: string; name: string; batches: { id: string; name: string; students: number }[] }[];
  staff: NamedItem[];
}

export interface ScoreCell {
  parameterId: string;
  value?: number;
  option?: string;
  comment?: string;
}

export interface ScoreSheetStudent {
  studentId: string;
  studentNo: number;
  name: string;
  /** Batch in which this student was already scored; the row is read only here. */
  lockedBy?: string;
  onRoster: boolean;
  cells: ScoreCell[];
}

export interface ScoreSheet {
  assessmentId: string;
  assessmentName: string;
  startDate: string;
  endDate: string;
  batchId: string;
  batchName: string;
  centerName: string;
  status: ScoringStatus;
  version: number;
  assessedOn?: string;
  reopenReason?: string;
  editable: boolean;
  canReopen: boolean;
  tests: { id: string; name: string; parameters: AssessmentParameter[] }[];
  students: ScoreSheetStudent[];
}

export interface StudentAssessmentResult {
  parameterId: string;
  testName: string;
  parameterName: string;
  area: string;
  unit?: string;
  scoreType: ScoreType;
  value?: number;
  option?: string;
  comment?: string;
  previousValue?: number;
  previousOption?: string;
  previousOn?: string;
  trend?: Trend;
  /** 1 to 5, where the parameter has a norm for the student's age and gender. */
  grade?: number;
}

export interface StudentAssessment {
  assessmentId: string;
  assessmentName: string;
  batchName: string;
  assessedOn: string;
  results: StudentAssessmentResult[];
}

export type AgeBand = 'UNDER_6' | 'AGE_6_8' | 'AGE_9_11' | 'AGE_12_14' | 'AGE_15_17' | 'ADULT';

export interface ReportBlock {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  frequency: AssessmentFrequency;
  tests: string[];
  assessedFrom?: string;
  assessedTo?: string;
  students: number;
  studentsAssessed: number;
  staff: number;
  batches: number;
  batchesCompleted: number;
  showOnHome: boolean;
  canSetHome: boolean;
  gradableParameters: number;
  parametersWithNorms: number;
}

export interface ReportParameter {
  id: string;
  testId: string;
  testName: string;
  name: string;
  area: string;
  unit?: string;
  scoreType: ScoreType;
  betterWhen: BetterWhen;
  assessed: number;
  average?: number;
  lowest?: number;
  highest?: number;
  averageGrade?: number;
}

export interface ReportStudent {
  studentId: string;
  studentNo: number;
  name: string;
  centerName: string;
  batchName: string;
  gender?: Gender;
  age?: number;
  assessedOn: string;
  cells: { parameterId: string; value?: number; option?: string; comment?: string; grade?: number }[];
}

export interface AssessmentReport {
  assessment: ReportBlock;
  tests: NamedItem[];
  classes: NamedItem[];
  batches: { id: string; name: string; centerId: string }[];
  parameters: ReportParameter[];
  students: Page<ReportStudent>;
}

export interface LeaderboardRow {
  rank: number;
  studentId: string;
  studentNo: number;
  name: string;
  centerName: string;
  batchName: string;
  gender?: Gender;
  age?: number;
  value?: number;
  option?: string;
  grade?: number;
  score?: number;
  counted?: number;
  averageGrade?: number;
}

export interface Leaderboard {
  parameters: number;
  entries: Page<LeaderboardRow>;
}

export interface NormBand {
  gender?: Gender | null;
  ageFrom: number;
  ageTo: number;
  grade2: number;
  grade3: number;
  grade4: number;
  grade5: number;
}

export interface NormParameter {
  id: string;
  name: string;
  area: string;
  unit?: string;
  betterWhen: BetterWhen;
  bands: NormBand[];
}

export interface NormSheet {
  canEdit: boolean;
  tests: { id: string; name: string; parameters: NormParameter[] }[];
}

export interface PerformanceDashboardData {
  assessmentsCompleted: number;
  sheetsCompleted: number;
  studentsAssessed: number;
  activeStudents: number;
  activeAssessed: number;
  coverage: number;
  areas: { area: string; students: number; averageGrade: number }[];
  top: LeaderboardRow[];
  classes: { id: string; name: string; active: number; assessed: number; coverage: number }[];
  home: { assessmentId: string; name: string; endDate: string; top: LeaderboardRow[] }[];
}

export type CategoryScope = 'STAFF' | 'CENTER' | 'ACADEMY';
export type DrillStatus = 'ACTIVE' | 'INACTIVE';

export interface ActivityCategory {
  id: string;
  parentId?: string;
  name: string;
  /** Names from the top of the tree, e.g. "Age › U10". */
  path: string;
  level: number;
  scope: CategoryScope;
  active: boolean;
  /** Drills filed directly under this category. */
  drills: number;
}

export interface DrillSummary {
  id: string;
  name: string;
  objective?: string;
  categoryId?: string;
  category?: string;
  status: DrillStatus;
  coverUrl?: string;
  pictures: number;
  hasVideo: boolean;
}

export interface DrillDetail {
  id: string;
  name: string;
  objective?: string;
  setup?: string;
  instructions?: string;
  coachingPoints?: string;
  categoryId?: string;
  category?: string;
  videoUrl?: string;
  status: DrillStatus;
  media: { fileId: string; url: string }[];
  updatedAt: string;
}

export type CascadeType = 'DRILLS' | 'CATEGORIES' | 'TESTS';

export interface CascadeChoice {
  id: string;
  name: string;
}

export interface CascadeOptions {
  items: CascadeChoice[];
  academies: CascadeChoice[];
}

export interface CascadeResult {
  academies: { academyId: string; academy: string; copied: string[]; skipped: string[] }[];
}

/* ---------- lesson plans ---------- */

export type LessonPlanStatus = 'DRAFT' | 'PUBLISHED';

export interface LessonPlanSummary {
  id: string; name: string; centerId?: string; className?: string; batchId?: string; batchName?: string;
  planDate?: string; status: LessonPlanStatus; drills: number; totalMinutes: number; createdBy?: string; canChange: boolean;
}

export interface LessonPlanItem {
  id: string; drillId: string; drill: string; category?: string; drillStatus: DrillStatus; coverUrl?: string;
  objective?: string; setup?: string; instructions?: string; coachingPoints?: string; minutes: number; notes?: string;
}

export interface LessonPlanDetail {
  id: string; name: string; centerId?: string; className?: string; batchId?: string; batchName?: string;
  planDate?: string; objective?: string; notes?: string; status: LessonPlanStatus; totalMinutes: number;
  createdBy?: string; items: LessonPlanItem[]; canChange: boolean; canCopy: boolean; updatedAt: string;
}

export interface LessonPlanClass { id: string; name: string; batches: { id: string; name: string }[] }

export interface LessonPlanOptions { classes: LessonPlanClass[]; canCreate: boolean; academyWide: boolean }

export interface CompetitionLevel { id: string; sport: string; name: string; results: number }
export interface CompetitionRank { id: string; sport: string; label: string; points: number; results: number }
export interface CompetitionMaster { sports: string[]; levels: CompetitionLevel[]; ranks: CompetitionRank[]; canChange: boolean }
export interface CompetitionResult {
  id: string; name: string; sport: string; levelId: string; level: string; rankId: string; rank: string; points: number;
  date: string; venue?: string; notes?: string; recordedBy?: string;
}
export interface StudentCompetitions { items: CompetitionResult[]; totalPoints: number }

export interface RatingCategory { id: string; name: string; active: boolean; ratings: number }
export interface RatingSetup { categories: RatingCategory[]; labels: string[]; canChange: boolean }
export interface Rating { id: string; stars: number; comment?: string; ratedOn: string; ratedBy?: string }
export interface CategoryRatings { categoryId: string; name: string; active: boolean; current?: Rating; history: Rating[] }
export interface StudentRatings { categories: CategoryRatings[]; overall?: number; rated: number; labels: string[] }

/* ---------- reports page ---------- */

export type ReportColumnKind = 'TEXT' | 'NUMBER' | 'DATE' | 'DATETIME' | 'BADGE';

export interface ReportTable {
  title: string;
  columns: { label: string; kind: ReportColumnKind }[];
  rows: (string | null)[][];
  summary: { title: string; figures: { label: string; value: number }[] }[];
  page: number;
  size: number;
  total: number;
}

export interface ReportOptions {
  classes: { id: string; name: string; batches: { id: string; name: string }[] }[];
  tags: string[];
  kitSizes: string[];
  roles: string[];
  staff: { id: string; name: string }[];
}

export interface AttendanceTrackerReport {
  from: string;
  to: string;
  days: string[];
  summary: { totalStudents: number; presentAverage: number; absentAverage: number; attendancePercent: number };
  rows: {
    id: string; name: string; studentNo: string; age?: string; status: string; className?: string; batches?: string;
    daysAttended: number; cells: TrackerCell[];
  }[];
  page: number;
  size: number;
  total: number;
}
