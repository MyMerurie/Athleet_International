package com.athleet.academy.report.web;

import com.athleet.academy.attendance.dto.AttendanceDtos.PersonStatus;
import com.athleet.academy.report.domain.ReportType;
import com.athleet.academy.report.dto.AdminReportDtos.AttendanceTrackerReport;
import com.athleet.academy.report.dto.AdminReportDtos.ReportFilter;
import com.athleet.academy.report.dto.AdminReportDtos.ReportOptions;
import com.athleet.academy.report.dto.AdminReportDtos.ReportTable;
import com.athleet.academy.report.service.AdminReportService;
import com.athleet.core.common.error.NotFoundException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.UUID;

@RestController
@Validated
@RequestMapping("/api/v1/orgs/{orgId}/reports")
@Tag(name = "Reports")
public class AdminReportController {

    private static final String STATUSES = "ACTIVE|INACTIVE|IN|OUT|DRAFT|PUBLISHED";

    private final AdminReportService reports;

    public AdminReportController(AdminReportService reports) {
        this.reports = reports;
    }

    @Operation(summary = "The classes, batches, tags, kit sizes, roles and staff the report filters offer")
    @GetMapping("/options")
    public ReportOptions options(@PathVariable UUID orgId) {
        return reports.options(orgId);
    }

    @Operation(summary = "Student attendance day by day, with totals (at most 31 days)")
    @GetMapping("/attendance-tracker")
    public AttendanceTrackerReport attendanceTracker(
            @PathVariable UUID orgId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID centerId,
            @RequestParam(required = false) UUID batchId,
            @RequestParam(required = false) PersonStatus status,
            @RequestParam(required = false) @Size(max = 100) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size) {
        return reports.attendanceTracker(orgId, from, to, centerId, batchId, status, search, page, size);
    }

    @Operation(summary = "The attendance tracker as CSV")
    @GetMapping("/attendance-tracker/export")
    public ResponseEntity<byte[]> exportAttendanceTracker(
            @PathVariable UUID orgId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID centerId,
            @RequestParam(required = false) UUID batchId,
            @RequestParam(required = false) PersonStatus status,
            @RequestParam(required = false) @Size(max = 100) String search) {
        return csv("attendance-tracker.csv",
                reports.exportAttendanceTracker(orgId, from, to, centerId, batchId, status, search));
    }

    @Operation(summary = "One page of a report, with its columns and totals")
    @GetMapping("/{report}")
    public ReportTable table(
            @PathVariable UUID orgId, @PathVariable("report") String report,
            @RequestParam(required = false) UUID centerId,
            @RequestParam(required = false) UUID batchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) @Size(max = 100) String search,
            @RequestParam(required = false) @Pattern(regexp = STATUSES) String status,
            @RequestParam(required = false) @Size(max = 40) String tag,
            @RequestParam(required = false) @Size(max = 10) String kitSize,
            @RequestParam(required = false) @Size(max = 100) String reason,
            @RequestParam(required = false) @Pattern(regexp = "EMAIL|SMS") String channel,
            @RequestParam(required = false) @Pattern(regexp = "ACADEMY|CENTER|BATCH|STUDENT_STAFF") String scope,
            @RequestParam(required = false) UUID userId,
            @RequestParam(required = false) @Pattern(regexp = "STUDENT|STAFF") String audience,
            @RequestParam(required = false) @Size(max = 60) String role,
            @RequestParam(required = false) Boolean loggedIn,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size) {
        return reports.table(orgId, type(report), new ReportFilter(centerId, batchId, from, to, search, status, tag,
                kitSize, reason, channel, scope, userId, audience, role, loggedIn), page, size);
    }

    @Operation(summary = "A whole report as CSV, with the same filters")
    @GetMapping("/{report}/export")
    public ResponseEntity<byte[]> export(
            @PathVariable UUID orgId, @PathVariable("report") String report,
            @RequestParam(required = false) UUID centerId,
            @RequestParam(required = false) UUID batchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) @Size(max = 100) String search,
            @RequestParam(required = false) @Pattern(regexp = STATUSES) String status,
            @RequestParam(required = false) @Size(max = 40) String tag,
            @RequestParam(required = false) @Size(max = 10) String kitSize,
            @RequestParam(required = false) @Size(max = 100) String reason,
            @RequestParam(required = false) @Pattern(regexp = "EMAIL|SMS") String channel,
            @RequestParam(required = false) @Pattern(regexp = "ACADEMY|CENTER|BATCH|STUDENT_STAFF") String scope,
            @RequestParam(required = false) UUID userId,
            @RequestParam(required = false) @Pattern(regexp = "STUDENT|STAFF") String audience,
            @RequestParam(required = false) @Size(max = 60) String role,
            @RequestParam(required = false) Boolean loggedIn) {
        ReportType type = type(report);
        return csv(type.slug() + ".csv", reports.export(orgId, type, new ReportFilter(centerId, batchId, from, to, search,
                status, tag, kitSize, reason, channel, scope, userId, audience, role, loggedIn)));
    }

    private static ReportType type(String slug) {
        return ReportType.bySlug(slug).orElseThrow(() -> new NotFoundException("Report not found."));
    }

    private static ResponseEntity<byte[]> csv(String fileName, byte[] bytes) {
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(fileName).build().toString())
                .body(bytes);
    }
}
