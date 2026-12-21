package com.athleet.academy.report.dto;

import com.athleet.academy.attendance.dto.AttendanceDtos.TrackerCell;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AdminReportDtos {

    private AdminReportDtos() {
    }

    /** How a column's text is to be shown. Dates are ISO dates, date-times ISO instants. */
    public enum Kind { TEXT, NUMBER, DATE, DATETIME, BADGE }

    public record Column(String label, Kind kind) {
    }

    public record Figure(String label, long value) {
    }

    /** A titled row of totals above a report's table. */
    public record FigureGroup(String title, List<Figure> figures) {
    }

    /** One page of a report. Each row holds one text (or null) per column. */
    public record ReportTable(String title, List<Column> columns, List<List<String>> rows, List<FigureGroup> summary,
                              int page, int size, long total) {
    }

    /** Everything a report can be narrowed by. Each report uses the ones that apply to it. */
    public record ReportFilter(UUID centerId, UUID batchId, LocalDate from, LocalDate to, String search, String status,
                               String tag, String kitSize, String reason, String channel, String scope, UUID userId,
                               String audience, String role, Boolean loggedIn) {
    }

    public record Named(UUID id, String name) {
    }

    public record ClassOption(UUID id, String name, List<Named> batches) {
    }

    /** The choices behind the report filters, limited to what the caller may see. */
    public record ReportOptions(List<ClassOption> classes, List<String> tags, List<String> kitSizes, List<String> roles,
                                List<Named> staff) {
    }

    /** Averages are per day that has approved attendance; the percentage is of all approved student-days. */
    public record TrackerSummary(long totalStudents, double presentAverage, double absentAverage, int attendancePercent) {
    }

    public record TrackerStudent(UUID id, String name, String studentNo, String age, String status, String className,
                                 String batches, long daysAttended, List<TrackerCell> cells) {
    }

    public record AttendanceTrackerReport(LocalDate from, LocalDate to, List<LocalDate> days, TrackerSummary summary,
                                          List<TrackerStudent> rows, int page, int size, long total) {
    }
}
