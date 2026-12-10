package com.athleet.academy.report.service;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.academy.attendance.dto.AttendanceDtos.PersonStatus;
import com.athleet.academy.attendance.dto.AttendanceDtos.TrackerCell;
import com.athleet.academy.attendance.dto.AttendanceDtos.TrackerGrid;
import com.athleet.academy.attendance.dto.AttendanceDtos.TrackerRow;
import com.athleet.academy.attendance.dto.AttendanceDtos.TrackerType;
import com.athleet.academy.attendance.service.AttendanceClock;
import com.athleet.academy.attendance.service.AttendanceReportService;
import com.athleet.academy.center.domain.Batch;
import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.BatchRepository;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Csv;
import com.athleet.academy.common.Text;
import com.athleet.academy.report.domain.ReportType;
import com.athleet.academy.report.dto.AdminReportDtos.AttendanceTrackerReport;
import com.athleet.academy.report.dto.AdminReportDtos.Column;
import com.athleet.academy.report.dto.AdminReportDtos.Figure;
import com.athleet.academy.report.dto.AdminReportDtos.FigureGroup;
import com.athleet.academy.report.dto.AdminReportDtos.Kind;
import com.athleet.academy.report.dto.AdminReportDtos.ReportFilter;
import com.athleet.academy.report.dto.AdminReportDtos.ReportOptions;
import com.athleet.academy.report.dto.AdminReportDtos.ReportTable;
import com.athleet.academy.report.dto.AdminReportDtos.TrackerStudent;
import com.athleet.academy.report.dto.AdminReportDtos.TrackerSummary;
import com.athleet.academy.report.repository.AdminReportQueries;
import com.athleet.academy.report.repository.AdminReportQueries.AttendanceTotals;
import com.athleet.academy.report.repository.AdminReportQueries.LoginTotals;
import com.athleet.academy.report.repository.AdminReportQueries.Query;
import com.athleet.academy.report.repository.AdminReportQueries.Rows;
import com.athleet.academy.student.domain.Student;
import com.athleet.academy.student.repository.StudentRepository;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.Period;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import static com.athleet.academy.report.dto.AdminReportDtos.Kind.BADGE;
import static com.athleet.academy.report.dto.AdminReportDtos.Kind.DATE;
import static com.athleet.academy.report.dto.AdminReportDtos.Kind.DATETIME;
import static com.athleet.academy.report.dto.AdminReportDtos.Kind.NUMBER;
import static com.athleet.academy.report.dto.AdminReportDtos.Kind.TEXT;

/**
 * The Reports page: read-only tables over what the academy has recorded, on screen a page at a time and as CSV. Class
 * roles only ever see their own class.
 */
@Service
public class AdminReportService {

    private static final int MAX_EXPORT_ROWS = 10_000;
    private static final int MAX_TRACKER_EXPORT = 2_000;
    private static final int TRACKER_EXPORT_PAGE = 50;
    private static final DateTimeFormatter CSV_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final DateTimeFormatter CSV_DAY = DateTimeFormatter.ofPattern("dd-MM-yyyy");

    private final AccessService access;
    private final AdminReportQueries queries;
    private final AttendanceReportService attendance;
    private final AttendanceClock clock;
    private final StudentRepository students;
    private final CenterRepository centers;
    private final BatchRepository batches;

    public AdminReportService(AccessService access, AdminReportQueries queries, AttendanceReportService attendance,
                              AttendanceClock clock, StudentRepository students, CenterRepository centers,
                              BatchRepository batches) {
        this.access = access;
        this.queries = queries;
        this.attendance = attendance;
        this.clock = clock;
        this.students = students;
        this.centers = centers;
        this.batches = batches;
    }

    @Transactional(readOnly = true)
    public ReportOptions options(UUID orgId) {
        OrgAccess a = requireReports(orgId);
        boolean seesStudents = a.can(AppModule.STUDENT, AccessLevel.VIEW);
        boolean seesStaff = a.can(AppModule.STAFF, AccessLevel.VIEW);
        boolean seesInOut = ReportType.IN_OUT.allows(m -> a.can(m, AccessLevel.VIEW));
        CenterScope center = a.scope();
        return new ReportOptions(queries.classOptions(orgId, center),
                seesStudents ? queries.tagOptions(orgId, center) : List.of(),
                seesStudents ? queries.kitSizeOptions(orgId, center) : List.of(),
                seesStaff ? queries.roleOptions(orgId) : List.of(),
                seesInOut ? queries.staffOptions(orgId, center) : List.of());
    }

    // ---------------------------------------------------------------- table reports

    @Transactional(readOnly = true)
    public ReportTable table(UUID orgId, ReportType type, ReportFilter filter, int page, int size) {
        Query q = prepare(orgId, type, filter);
        int pageSize = Math.min(Math.max(size, 1), Pages.MAX_SIZE);
        int pageNo = Math.max(page, 0);
        Rows rows = run(type, q, pageSize, (long) pageNo * pageSize);
        return new ReportTable(type.title(), columns(type), rows.rows(), summary(type, q, rows.total()), pageNo, pageSize,
                rows.total());
    }

    @Transactional(readOnly = true)
    public byte[] export(UUID orgId, ReportType type, ReportFilter filter) {
        Query q = prepare(orgId, type, filter);
        Rows rows = run(type, q, MAX_EXPORT_ROWS, 0);
        requireExportable(rows.total(), MAX_EXPORT_ROWS);
        List<Column> columns = columns(type);
        Csv csv = new Csv().line(columns.stream().map(c -> Csv.text(c.label())).toList());
        for (List<String> row : rows.rows()) {
            List<String> line = new ArrayList<>(columns.size());
            for (int i = 0; i < columns.size(); i++) {
                line.add(Csv.text(forCsv(columns.get(i).kind(), row.get(i))));
            }
            csv.line(line);
        }
        return csv.bytes();
    }

    private static String forCsv(Kind kind, String value) {
        if (value == null || kind != DATETIME) {
            return value;
        }
        return Instant.parse(value).atZone(AttendanceClock.ZONE).format(CSV_TIME);
    }

    private static void requireExportable(long total, int limit) {
        if (total > limit) {
            throw new BusinessRuleException("TOO_MANY_ROWS",
                    "More than " + limit + " rows match. Narrow the filters and export again.");
        }
    }

    private OrgAccess requireReports(UUID orgId) {
        return access.require(orgId, AppModule.REPORTS, AccessLevel.VIEW);
    }

    /** Checks REPORTS and the report's own modules, and limits the filter to what the caller may see. */
    private Query prepare(UUID orgId, ReportType type, ReportFilter f) {
        OrgAccess a = requireReports(orgId);
        if (!type.allows(m -> a.can(m, AccessLevel.VIEW))) {
            // Refuse on a module that is actually missing.
            type.modules().stream().filter(m -> !a.can(m, AccessLevel.VIEW)).findFirst()
                    .ifPresent(m -> access.require(orgId, m, AccessLevel.VIEW));
        }
        if (f.from() != null && f.to() != null && f.to().isBefore(f.from())) {
            throw new BusinessRuleException("INVALID_RANGE", "The end date is before the start date.");
        }
        // Lesson plans: a class role also sees published academy-wide plans, so its classes are passed separately and
        // the class filter alone narrows the rows.
        CenterScope centers = type == ReportType.ACTIVITY_STATUS ? requested(a, f.centerId()) : a.scope(f.centerId());
        return query(a, f, centers);
    }

    private static CenterScope requested(OrgAccess a, UUID centerId) {
        if (centerId == null) {
            return CenterScope.everyCenter();
        }
        a.requireCenter(centerId);
        return CenterScope.one(centerId);
    }

    private static Query query(OrgAccess a, ReportFilter f, CenterScope centers) {
        return new Query(a.organizationId(), centers, a.scope(), f.batchId(), f.from(), f.to(),
                startOf(f.from()), f.to() == null ? null : startOf(f.to().plusDays(1)), Text.likePattern(f.search()),
                Text.clean(f.status()), Text.clean(f.tag()), Text.clean(f.kitSize()), Text.likePattern(f.reason()),
                Text.clean(f.channel()), Text.clean(f.scope()), f.userId(), a.userId(), a.allCenters(),
                a.can(AppModule.STUDENT, AccessLevel.VIEW), a.can(AppModule.STAFF, AccessLevel.VIEW),
                Text.clean(f.audience()), Text.clean(f.role()), f.loggedIn());
    }

    private static OffsetDateTime startOf(LocalDate day) {
        return day == null ? null : day.atStartOfDay(AttendanceClock.ZONE).toOffsetDateTime();
    }

    private Rows run(ReportType type, Query q, int limit, long offset) {
        return switch (type) {
            case DEREGISTERED_STUDENTS -> queries.deregistered(q, limit, offset);
            case LOGIN_STATUS -> queries.logins(q, limit, offset);
            case KIT_SIZE -> queries.kitSizes(q, limit, offset);
            case COMMUNICATION_HISTORY -> queries.communications(q, limit, offset);
            case BATCH_ALLOCATION -> queries.batches(q, limit, offset);
            case IN_OUT -> queries.inOut(q, limit, offset);
            case STUDENT_TAGS -> queries.tags(q, limit, offset);
            case ACTIVITY_STATUS -> queries.activities(q, limit, offset);
        };
    }

    private static List<Column> columns(ReportType type) {
        return switch (type) {
            case DEREGISTERED_STUDENTS -> List.of(col("Student ID", TEXT), col("Name", TEXT), col("Gender", TEXT),
                    col("Mobile", TEXT), col("Class", TEXT), col("Batch", TEXT), col("Deregistered On", DATETIME),
                    col("Reason", TEXT), col("Deregistered By", TEXT));
            case LOGIN_STATUS -> List.of(col("Name", TEXT), col("Gender", TEXT), col("Email", TEXT), col("Mobile", TEXT),
                    col("Role", BADGE), col("Has Logged In", BADGE), col("Last Logged In", DATETIME));
            case KIT_SIZE -> List.of(col("Student ID", TEXT), col("Name", TEXT), col("Gender", TEXT), col("Class", TEXT),
                    col("Batch", TEXT), col("Kit Size", TEXT));
            case COMMUNICATION_HISTORY -> List.of(col("Sent On", DATETIME), col("Channel", BADGE), col("Recipient Group", TEXT),
                    col("Sent To", TEXT), col("Subject", TEXT), col("Recipients", NUMBER), col("Failed", NUMBER),
                    col("Read", NUMBER), col("Sent By", TEXT), col("Status", BADGE));
            case BATCH_ALLOCATION -> List.of(col("Class", TEXT), col("Batch", TEXT), col("Status", BADGE),
                    col("Training Times", TEXT), col("Coaches", TEXT), col("Capacity", NUMBER), col("Students", NUMBER),
                    col("Free Places", NUMBER), col("Roster", TEXT));
            case IN_OUT -> List.of(col("Date", DATE), col("Name", TEXT), col("Role", TEXT), col("Class", TEXT),
                    col("Batch", TEXT), col("In", DATETIME), col("Out", DATETIME), col("Duration", TEXT),
                    col("Source", TEXT), col("Outside Geofence", BADGE));
            case STUDENT_TAGS -> List.of(col("Student ID", TEXT), col("Name", TEXT), col("Class", TEXT), col("Batch", TEXT),
                    col("Tags", TEXT));
            case ACTIVITY_STATUS -> List.of(col("Lesson Plan", TEXT), col("Class", TEXT), col("Batch", TEXT),
                    col("Plan Date", DATE), col("Status", BADGE), col("Drills", NUMBER), col("Minutes", NUMBER),
                    col("Created By", TEXT));
        };
    }

    private static Column col(String label, Kind kind) {
        return new Column(label, kind);
    }

    private List<FigureGroup> summary(ReportType type, Query q, long total) {
        return switch (type) {
            case DEREGISTERED_STUDENTS -> group("Totals", List.of(new Figure("Deregistered students", total)));
            case LOGIN_STATUS -> loginSummary(q);
            case KIT_SIZE -> group("Students by kit size", queries.kitTotals(q));
            case COMMUNICATION_HISTORY -> group("Totals", queries.communicationTotals(q));
            case BATCH_ALLOCATION -> group("Totals", queries.batchTotals(q));
            case IN_OUT -> group("Totals", queries.inOutTotals(q));
            case STUDENT_TAGS -> group("Students by tag", queries.tagTotals(q));
            case ACTIVITY_STATUS -> group("Totals", queries.activityTotals(q));
        };
    }

    private static List<FigureGroup> group(String title, List<Figure> figures) {
        return figures.isEmpty() ? List.of() : List.of(new FigureGroup(title, figures));
    }

    /** One panel per side the caller may see; each counts everyone in scope, whatever the table is filtered to. */
    private List<FigureGroup> loginSummary(Query q) {
        Map<String, LoginTotals> totals = queries.loginTotals(q).stream()
                .collect(Collectors.toMap(LoginTotals::audience, Function.identity()));
        List<FigureGroup> groups = new ArrayList<>();
        if (q.students()) {
            groups.add(loginGroup("Student", totals.get("STUDENT")));
        }
        if (q.staff()) {
            groups.add(loginGroup("Staff", totals.get("STAFF")));
        }
        return groups;
    }

    private static FigureGroup loginGroup(String title, LoginTotals t) {
        long total = t == null ? 0 : t.total();
        long in = t == null ? 0 : t.loggedIn();
        return new FigureGroup(title, List.of(new Figure("Total", total), new Figure("Total Logged In", in),
                new Figure("Total Logged Out", total - in)));
    }

    // ---------------------------------------------------------------- attendance tracker

    /** The attendance tracker grid for students, with the student's details and totals over everyone filtered. */
    @Transactional(readOnly = true)
    public AttendanceTrackerReport attendanceTracker(UUID orgId, LocalDate from, LocalDate to, UUID centerId, UUID batchId,
                                                     PersonStatus status, String search, int page, int size) {
        OrgAccess a = requireReports(orgId);
        PersonStatus st = status == null ? PersonStatus.ACTIVE : status;
        // Checks ATTENDANCE, the date range and the class.
        TrackerGrid grid = attendance.tracker(orgId, TrackerType.STUDENT, from, to, centerId, batchId, st, search, page, size);
        ReportFilter f = new ReportFilter(centerId, batchId, from, to, search, st.name(), null, null, null, null, null,
                null, null, null, null);
        AttendanceTotals t = queries.attendanceTotals(query(a, f, a.scope(centerId)));
        return new AttendanceTrackerReport(grid.from(), grid.to(), grid.days(), summary(t), trackerStudents(orgId, grid),
                grid.page(), grid.size(), grid.total());
    }

    @Transactional(readOnly = true)
    public byte[] exportAttendanceTracker(UUID orgId, LocalDate from, LocalDate to, UUID centerId, UUID batchId,
                                          PersonStatus status, String search) {
        requireReports(orgId);
        List<TrackerStudent> all = new ArrayList<>();
        List<LocalDate> days;
        int page = 0;
        while (true) {
            TrackerGrid grid = attendance.tracker(orgId, TrackerType.STUDENT, from, to, centerId, batchId, status, search,
                    page++, TRACKER_EXPORT_PAGE);
            requireExportable(grid.total(), MAX_TRACKER_EXPORT);
            days = grid.days();
            all.addAll(trackerStudents(orgId, grid));
            if (grid.rows().isEmpty() || all.size() >= grid.total()) {
                break;
            }
        }
        List<String> header = new ArrayList<>(List.of("Sl.", "Name", "Age", "Student ID", "Status", "Class", "Batch",
                "Days Attended"));
        days.forEach(d -> header.add(d.format(CSV_DAY)));
        Csv csv = new Csv().line(header);
        int n = 0;
        for (TrackerStudent s : all) {
            Map<LocalDate, TrackerCell> cells = s.cells().stream().collect(Collectors.toMap(TrackerCell::date, Function.identity()));
            List<String> line = new ArrayList<>(List.of(String.valueOf(++n), Csv.text(s.name()), Csv.text(s.age()),
                    Csv.text(s.studentNo()), s.status(), Csv.text(s.className()), Csv.text(s.batches()),
                    String.valueOf(s.daysAttended())));
            for (LocalDate d : days) {
                TrackerCell c = cells.get(d);
                // A dash alone would read as the start of a formula, so a day without a mark is left empty.
                line.add(c == null ? "" : "R".equals(c.code()) ? "R (rejected)" : c.pending() ? c.code() + " (not approved)" : c.code());
            }
            csv.line(line);
        }
        return csv.bytes();
    }

    private static TrackerSummary summary(AttendanceTotals t) {
        long marked = t.present() + t.absent();
        return new TrackerSummary(t.students(), perDay(t.present(), t.days()), perDay(t.absent(), t.days()),
                marked == 0 ? 0 : (int) Math.round(t.present() * 100.0 / marked));
    }

    private static double perDay(long count, long days) {
        return days == 0 ? 0 : Math.round(count * 10.0 / days) / 10.0;
    }

    private List<TrackerStudent> trackerStudents(UUID orgId, TrackerGrid grid) {
        List<UUID> ids = grid.rows().stream().map(TrackerRow::id).toList();
        if (ids.isEmpty()) {
            return List.of();
        }
        Map<UUID, Student> byId = students.findByOrganizationIdAndIdIn(orgId, ids).stream()
                .collect(Collectors.toMap(Student::getId, Function.identity()));
        Set<UUID> batchIds = new HashSet<>();
        byId.values().forEach(s -> batchIds.addAll(s.getBatchIds()));
        Map<UUID, String> classNames = centers.findByIdIn(byId.values().stream().map(Student::getCenterId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Center::getId, Center::getName));
        Map<UUID, String> batchNames = new HashMap<>();
        if (!batchIds.isEmpty()) {
            batches.findByIdIn(batchIds).forEach((Batch b) -> batchNames.put(b.getId(), b.getName()));
        }
        LocalDate today = clock.today();
        return grid.rows().stream().map(r -> {
            Student s = byId.get(r.id());
            String names = s.getBatchIds().stream().map(batchNames::get).filter(java.util.Objects::nonNull).sorted()
                    .collect(Collectors.joining(", "));
            return new TrackerStudent(r.id(), r.name(), "#" + s.getStudentNo(), age(s.getDateOfBirth(), today),
                    s.getStatus() == com.athleet.academy.student.domain.StudentStatus.ACTIVE ? "Active" : "Deregistered",
                    classNames.get(s.getCenterId()), names.isEmpty() ? null : names, r.present(), r.cells());
        }).toList();
    }

    private static String age(LocalDate born, LocalDate today) {
        if (born == null || born.isAfter(today)) {
            return null;
        }
        Period p = Period.between(born, today);
        return plural(p.getYears(), "Year") + " " + plural(p.getMonths(), "Month");
    }

    private static String plural(int n, String unit) {
        return n + " " + (n == 1 ? unit : unit + "s");
    }
}
