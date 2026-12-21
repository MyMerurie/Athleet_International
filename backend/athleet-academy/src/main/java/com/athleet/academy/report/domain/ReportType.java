package com.athleet.academy.report.domain;

import com.athleet.core.iam.domain.AppModule;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.function.Predicate;

/**
 * The table reports of the Reports page. Besides REPORTS, each needs view access to the module its records belong to.
 * Where two are listed, either one is enough and the report shows only what that access covers, unless the report is
 * marked as needing both.
 */
public enum ReportType {

    DEREGISTERED_STUDENTS("deregistered-students", "Deregistered Student", AppModule.STUDENT),
    LOGIN_STATUS("login-status", "User Login Status Report", AppModule.STUDENT, AppModule.STAFF),
    KIT_SIZE("kit-size", "Kit Size Report", AppModule.STUDENT),
    COMMUNICATION_HISTORY("communication-history", "Communication History Report", AppModule.MESSAGING),
    BATCH_ALLOCATION("batch-allocation", "Batch Allocation Report", AppModule.STUDENT),
    /** Staff punches: attendance records about staff, so both are needed. */
    IN_OUT("in-out", "In/Out Report", true, AppModule.ATTENDANCE, AppModule.STAFF),
    STUDENT_TAGS("student-tags", "Student Tags Report", AppModule.STUDENT),
    ACTIVITY_STATUS("activity-status", "Activity Status Report", AppModule.COACHING_DRILLS);

    private final String slug;
    private final String title;
    private final boolean needsAll;
    private final List<AppModule> modules;

    ReportType(String slug, String title, AppModule... modules) {
        this(slug, title, false, modules);
    }

    ReportType(String slug, String title, boolean needsAll, AppModule... modules) {
        this.slug = slug;
        this.title = title;
        this.needsAll = needsAll;
        this.modules = List.of(modules);
    }

    public static Optional<ReportType> bySlug(String slug) {
        return Arrays.stream(values()).filter(t -> t.slug.equals(slug)).findFirst();
    }

    /** Whether someone who can view these modules may open the report. */
    public boolean allows(Predicate<AppModule> canView) {
        return needsAll ? modules.stream().allMatch(canView) : modules.stream().anyMatch(canView);
    }

    public String slug() { return slug; }
    public String title() { return title; }
    public List<AppModule> modules() { return modules; }
}
