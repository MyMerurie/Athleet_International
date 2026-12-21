package com.athleet.academy.assessment.service;

import com.athleet.academy.assessment.domain.Assessment;
import com.athleet.academy.assessment.dto.ReportDtos.AreaGradeRow;
import com.athleet.academy.assessment.dto.ReportDtos.ClassCompletion;
import com.athleet.academy.assessment.dto.ReportDtos.HomeBoard;
import com.athleet.academy.assessment.dto.ReportDtos.LeaderboardRow;
import com.athleet.academy.assessment.dto.ReportDtos.Performance;
import com.athleet.academy.assessment.repository.AssessmentRepository;
import com.athleet.academy.assessment.repository.ReportQueries;
import com.athleet.academy.assessment.repository.ReportQueries.ClassCount;
import com.athleet.academy.assessment.repository.ReportQueries.Completed;
import com.athleet.academy.assessment.repository.ReportQueries.Scope;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** The dashboard's Performance tab. Needs to view both the dashboard and assessments, as it names students. */
@Service
public class PerformanceService {

    private static final int TOP = 5;
    private static final int HOME_BOARDS = 5;

    private final AccessService access;
    private final AssessmentRepository assessments;
    private final ReportQueries queries;

    public PerformanceService(AccessService access, AssessmentRepository assessments, ReportQueries queries) {
        this.access = access;
        this.assessments = assessments;
        this.queries = queries;
    }

    @Transactional(readOnly = true)
    public Performance performance(UUID orgId, LocalDate from, LocalDate to) {
        OrgAccess a = access.require(orgId, AppModule.DASHBOARD, AccessLevel.VIEW);
        if (!a.can(AppModule.ASSESSMENT, AccessLevel.VIEW)) {
            throw new ForbiddenException("You don't have access to assessments.");
        }
        if (from != null && to != null && to.isBefore(from)) {
            throw new BusinessRuleException("INVALID_RANGE", "The end date must be on or after the start date.");
        }
        Scope scope = Scope.period(orgId, a.scope(), from, to);
        Completed completed = queries.completed(scope);
        List<ClassCount> counts = queries.coverageByClass(scope);
        long active = counts.stream().mapToLong(ClassCount::active).sum();
        long activeAssessed = counts.stream().mapToLong(ClassCount::assessed).sum();
        return new Performance(completed.assessments(), completed.sheets(), queries.countAssessedStudents(scope),
                active, activeAssessed, percent(activeAssessed, active),
                queries.gradesByArea(scope).stream()
                        .map(r -> new AreaGradeRow(r.area(), r.students(), r.averageGrade())).toList(),
                top(scope),
                counts.stream().map(c -> new ClassCompletion(c.centerId(), c.centerName(), c.active(), c.assessed(),
                        percent(c.assessed(), c.active()))).toList(),
                homeBoards(a));
    }

    private List<LeaderboardRow> top(Scope scope) {
        return queries.overallLeaderboard(scope, null, TOP, 0).stream().map(LeaderboardService::row).toList();
    }

    /** Leaderboards pinned to the home page, newest assessment first, whatever period is chosen. */
    private List<HomeBoard> homeBoards(OrgAccess a) {
        List<Assessment> pinned = assessments.onHome(a.organizationId(), a.scope(), PageRequest.of(0, HOME_BOARDS));
        return pinned.stream()
                .map(x -> new HomeBoard(x.getId(), x.getName(), x.getEndDate(),
                        top(Scope.assessment(a.organizationId(), x.getId(), a.scope(), null, null, null))))
                .toList();
    }

    private static int percent(long part, long whole) {
        return whole <= 0 ? 0 : (int) Math.round(part * 100.0 / whole);
    }
}
