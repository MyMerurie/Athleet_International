package com.athleet.academy.assessment.service;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.academy.assessment.domain.Assessment;
import com.athleet.academy.assessment.domain.AssessmentBatch;
import com.athleet.academy.assessment.domain.AssessmentTest;
import com.athleet.academy.assessment.domain.ScoringStatus;
import com.athleet.academy.assessment.dto.AssessmentDtos.ParameterResponse;
import com.athleet.academy.assessment.dto.ReportDtos.Report;
import com.athleet.academy.assessment.dto.ReportDtos.ReportBatch;
import com.athleet.academy.assessment.dto.ReportDtos.ReportBlock;
import com.athleet.academy.assessment.dto.ReportDtos.ReportCell;
import com.athleet.academy.assessment.dto.ReportDtos.ReportParameter;
import com.athleet.academy.assessment.dto.ReportDtos.ReportStudent;
import com.athleet.academy.assessment.dto.ScoringDtos.GridTest;
import com.athleet.academy.assessment.dto.ScoringDtos.Ref;
import com.athleet.academy.assessment.repository.AssessmentBatchRepository;
import com.athleet.academy.assessment.repository.AssessmentRepository;
import com.athleet.academy.assessment.repository.AssessmentTestRepository;
import com.athleet.academy.assessment.repository.ReportQueries;
import com.athleet.academy.assessment.repository.ReportQueries.CellRow;
import com.athleet.academy.assessment.repository.ReportQueries.NormCount;
import com.athleet.academy.assessment.repository.ReportQueries.Person;
import com.athleet.academy.assessment.repository.ReportQueries.Scope;
import com.athleet.academy.assessment.repository.ReportQueries.Stat;
import com.athleet.academy.center.domain.Batch;
import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.BatchRepository;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Csv;
import com.athleet.academy.common.Text;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Reports on assessments that have completed score sheets. A class role sees only its own class: its batches, its
 * students and their averages.
 */
@Service
public class ReportService {

    /** The most assessments one export of the list holds. */
    private static final int MAX_LIST_EXPORT = 1000;
    private static final int MAX_REPORT_EXPORT = 20000;

    private final AccessService access;
    private final AssessmentService assessmentService;
    private final ScoreService scoreService;
    private final AssessmentRepository assessments;
    private final AssessmentBatchRepository assessmentBatches;
    private final AssessmentTestRepository tests;
    private final BatchRepository batches;
    private final CenterRepository centers;
    private final ReportQueries queries;
    private final AuditService audit;

    public ReportService(AccessService access, AssessmentService assessmentService, ScoreService scoreService,
                         AssessmentRepository assessments, AssessmentBatchRepository assessmentBatches,
                         AssessmentTestRepository tests, BatchRepository batches, CenterRepository centers,
                         ReportQueries queries, AuditService audit) {
        this.access = access;
        this.assessmentService = assessmentService;
        this.scoreService = scoreService;
        this.assessments = assessments;
        this.assessmentBatches = assessmentBatches;
        this.tests = tests;
        this.batches = batches;
        this.centers = centers;
        this.queries = queries;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public PageResponse<ReportBlock> list(UUID orgId, String search, int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.VIEW);
        Page<Assessment> found = assessments.reportable(orgId, a.scope(), Text.likePattern(search),
                Pages.of(page, size, null, Map.of(), Sort.unsorted()));
        return new PageResponse<>(blocks(a, found.getContent()), found.getNumber(), found.getSize(),
                found.getTotalElements());
    }

    /** The list as CSV: one line per assessment. */
    @Transactional(readOnly = true)
    public byte[] exportList(UUID orgId, String search) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.VIEW);
        List<Assessment> found = assessments
                .reportable(orgId, a.scope(), Text.likePattern(search), PageRequest.of(0, MAX_LIST_EXPORT))
                .getContent();
        Csv csv = new Csv().line(List.of("Assessment", "Start Date", "End Date", "Tests", "Assessed From",
                "Assessed To", "Students", "Staff", "Players Assessed", "Batches Completed", "Batches",
                "Parameters With Norms", "Parameters That Can Have Norms"));
        for (ReportBlock b : blocks(a, found)) {
            csv.line(List.of(Csv.text(b.name()), b.startDate().toString(), b.endDate().toString(),
                    Csv.text(String.join("; ", b.tests())), date(b.assessedFrom()), date(b.assessedTo()),
                    Integer.toString(b.students()), Integer.toString(b.staff()), Integer.toString(b.studentsAssessed()),
                    Integer.toString(b.batchesCompleted()), Integer.toString(b.batches()),
                    Long.toString(b.parametersWithNorms()), Long.toString(b.gradableParameters())));
        }
        return csv.bytes();
    }

    /** Every assessed student's results, a page at a time, with each parameter's figures over the whole group. */
    @Transactional(readOnly = true)
    public Report report(UUID orgId, UUID assessmentId, UUID centerId, UUID batchId, String search, int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.VIEW);
        Assessment assessment = assessmentService.load(a, assessmentId);
        List<AssessmentBatch> rows = rows(a, assessmentId);
        Scope scope = Scope.assessment(orgId, assessmentId, checkCenter(a, rows, centerId), checkBatch(rows, batchId),
                null, null);

        Pageable bounds = Pages.of(page, size, null, Map.of(), Sort.unsorted());
        String pattern = Text.likePattern(search);
        List<Person> people = queries.students(scope, pattern, bounds.getPageSize(), bounds.getOffset());
        List<ReportStudent> students = withCells(people,
                queries.cells(scope, people.stream().map(Person::studentId).toList()));
        PageResponse<ReportStudent> paged = new PageResponse<>(students, bounds.getPageNumber(), bounds.getPageSize(),
                queries.countStudents(scope, pattern));

        List<AssessmentBatch> completed = rows.stream().filter(r -> r.getStatus() == ScoringStatus.COMPLETED).toList();
        Map<UUID, Batch> batchById = batches.findByIdIn(completed.stream().map(AssessmentBatch::getBatchId).toList())
                .stream().collect(Collectors.toMap(Batch::getId, Function.identity()));
        List<ReportBatch> batchOptions = completed.stream()
                .map(r -> new ReportBatch(r.getBatchId(), batchById.get(r.getBatchId()).getName(), r.getCenterId()))
                .sorted(Comparator.comparing(ReportBatch::name, String.CASE_INSENSITIVE_ORDER)).toList();
        List<Ref> classes = centers
                .findByIdIn(completed.stream().map(AssessmentBatch::getCenterId).collect(Collectors.toSet()))
                .stream().map(c -> new Ref(c.getId(), c.getName()))
                .sorted(Comparator.comparing(Ref::name, String.CASE_INSENSITIVE_ORDER)).toList();
        List<GridTest> grid = scoreService.gridTests(assessment);
        return new Report(blocks(a, List.of(assessment)).get(0),
                grid.stream().map(t -> new Ref(t.id(), t.name())).toList(), classes, batchOptions,
                parameters(grid, queries.parameterStats(scope)), paged);
    }

    /** The whole report of the chosen group as CSV, with a closing line of averages. */
    @Transactional
    public byte[] export(UUID orgId, UUID assessmentId, UUID centerId, UUID batchId) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.VIEW);
        Assessment assessment = assessmentService.load(a, assessmentId);
        List<AssessmentBatch> rows = rows(a, assessmentId);
        Scope scope = Scope.assessment(orgId, assessmentId, checkCenter(a, rows, centerId), checkBatch(rows, batchId),
                null, null);

        List<CellRow> cells = queries.cells(scope);
        List<ReportStudent> students = withCells(queries.students(scope, null, MAX_REPORT_EXPORT, 0), cells);
        List<GridTest> grid = scoreService.gridTests(assessment);
        List<ReportParameter> parameters = parameters(grid, queries.parameterStats(scope));
        Set<UUID> graded = cells.stream().filter(c -> c.grade() != null).map(CellRow::parameterId)
                .collect(Collectors.toSet());
        Set<UUID> commented = cells.stream().filter(c -> c.comment() != null).map(CellRow::parameterId)
                .collect(Collectors.toSet());

        boolean severalTests = grid.size() > 1;
        List<String> header = new ArrayList<>(List.of("Student ID", "Student Name", "Class", "Batch", "Gender", "Age",
                "Assessed On"));
        for (ReportParameter p : parameters) {
            String name = (severalTests ? p.testName() + ": " : "") + p.name()
                    + (p.unit() == null ? "" : " (" + p.unit() + ")");
            header.add(Csv.text(name));
            if (graded.contains(p.id())) {
                header.add(Csv.text(name + " grade"));
            }
            if (commented.contains(p.id())) {
                header.add(Csv.text(name + " comment"));
            }
        }
        Csv csv = new Csv().line(header);
        for (ReportStudent s : students) {
            Map<UUID, ReportCell> byParameter = s.cells().stream()
                    .collect(Collectors.toMap(ReportCell::parameterId, Function.identity()));
            List<String> line = new ArrayList<>(List.of(Long.toString(s.studentNo()), Csv.text(s.name()),
                    Csv.text(s.centerName()), Csv.text(s.batchName()),
                    s.gender() == null ? "" : s.gender().name(), s.age() == null ? "" : s.age().toString(),
                    date(s.assessedOn())));
            for (ReportParameter p : parameters) {
                ReportCell c = byParameter.get(p.id());
                line.add(c == null ? "" : c.value() != null ? number(c.value()) : Csv.text(c.option()));
                if (graded.contains(p.id())) {
                    line.add(c == null || c.grade() == null ? "" : c.grade().toString());
                }
                if (commented.contains(p.id())) {
                    line.add(c == null ? "" : Csv.text(c.comment()));
                }
            }
            csv.line(line);
        }
        List<String> averages = new ArrayList<>(List.of("", "Average", "", "", "", "", ""));
        for (ReportParameter p : parameters) {
            averages.add(p.average() == null ? "" : number(p.average()));
            if (graded.contains(p.id())) {
                averages.add(p.averageGrade() == null ? "" : number(p.averageGrade()));
            }
            if (commented.contains(p.id())) {
                averages.add("");
            }
        }
        csv.line(averages);
        audit.record(orgId, a.userId(), "ASSESSMENT_REPORT", assessmentId, "EXPORT", "students=" + students.size());
        return csv.bytes();
    }

    /** Puts an assessment's leaderboard on the home page, or takes it off. */
    @Transactional
    public ReportBlock showOnHome(UUID orgId, UUID assessmentId, boolean show) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.MANAGE);
        Assessment assessment = assessmentService.load(a, assessmentId);
        if (!AssessmentService.mayChange(a, assessment, assessmentBatches.findByAssessmentId(assessmentId))) {
            throw new ForbiddenException("Only head office can change this assessment.");
        }
        assessment.setShowOnHome(show);
        assessments.flush();
        audit.record(orgId, a.userId(), "ASSESSMENT", assessmentId, "UPDATE", "home=" + show);
        return blocks(a, List.of(assessment)).get(0);
    }

    // ---------------------------------------------------------------- shared with leaderboards

    /** The assessment's batches within the caller's scope. */
    List<AssessmentBatch> rows(OrgAccess a, UUID assessmentId) {
        return assessmentBatches.findByAssessmentId(assessmentId).stream()
                .filter(r -> a.inScope(r.getCenterId())).toList();
    }

    /** The classes to narrow to: the one asked for (which must take part and be in scope), else the caller's scope. */
    static CenterScope checkCenter(OrgAccess a, List<AssessmentBatch> rows, UUID centerId) {
        if (centerId != null && rows.stream().noneMatch(r -> r.getCenterId().equals(centerId))) {
            throw new NotFoundException("Class not found.");
        }
        return a.scope(centerId);
    }

    static UUID checkBatch(List<AssessmentBatch> rows, UUID batchId) {
        if (batchId != null && rows.stream().noneMatch(r -> r.getBatchId().equals(batchId))) {
            throw new NotFoundException("Batch not found.");
        }
        return batchId;
    }

    // ---------------------------------------------------------------- internals

    private static String date(LocalDate date) {
        return date == null ? "" : date.toString();
    }

    private static String number(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }

    private static List<ReportStudent> withCells(List<Person> people, List<CellRow> cells) {
        Map<UUID, List<ReportCell>> byStudent = cells.stream().collect(Collectors.groupingBy(CellRow::studentId,
                Collectors.mapping(c -> new ReportCell(c.parameterId(), c.value(), c.option(), c.comment(), c.grade()),
                        Collectors.toList())));
        return people.stream().map(p -> new ReportStudent(p.studentId(), p.studentNo(), p.name(), p.centerName(),
                p.batchName(), p.gender(), p.age(), p.assessedOn(),
                byStudent.getOrDefault(p.studentId(), List.of()))).toList();
    }

    private static List<ReportParameter> parameters(List<GridTest> grid, List<Stat> stats) {
        Map<UUID, Stat> byParameter = stats.stream().collect(Collectors.toMap(Stat::parameterId, Function.identity()));
        List<ReportParameter> out = new ArrayList<>();
        for (GridTest t : grid) {
            for (ParameterResponse p : t.parameters()) {
                Stat s = byParameter.get(p.id());
                out.add(new ReportParameter(p.id(), t.id(), t.name(), p.name(), p.area(), p.unit(), p.scoreType(),
                        p.betterWhen(), s == null ? 0 : s.assessed(), s == null ? null : s.average(),
                        s == null ? null : s.lowest(), s == null ? null : s.highest(),
                        s == null ? null : s.averageGrade()));
            }
        }
        return out;
    }

    private List<ReportBlock> blocks(OrgAccess a, List<Assessment> found) {
        if (found.isEmpty()) {
            return List.of();
        }
        List<AssessmentBatch> every = assessmentBatches
                .findByAssessmentIdIn(found.stream().map(Assessment::getId).toList());
        Map<UUID, List<AssessmentBatch>> everyByAssessment = every.stream()
                .collect(Collectors.groupingBy(AssessmentBatch::getAssessmentId));
        List<AssessmentBatch> mine = every.stream()
                .filter(r -> a.inScope(r.getCenterId())).toList();
        AssessmentService.Counts counts = assessmentService.counts(a.organizationId(), mine);
        Map<UUID, List<AssessmentBatch>> byAssessment = mine.stream()
                .collect(Collectors.groupingBy(AssessmentBatch::getAssessmentId));
        Set<UUID> testIds = found.stream().flatMap(x -> x.getTestIds().stream())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Map<UUID, String> testNames = tests.findAllById(testIds).stream()
                .collect(Collectors.toMap(AssessmentTest::getId, AssessmentTest::getName));
        Map<UUID, NormCount> norms = queries.normCounts(a.organizationId(), testIds).stream()
                .collect(Collectors.toMap(NormCount::testId, Function.identity()));
        return found.stream().map(x -> {
            List<AssessmentBatch> rows = byAssessment.getOrDefault(x.getId(), List.of());
            List<AssessmentBatch> done = rows.stream()
                    .filter(r -> r.getStatus() == ScoringStatus.COMPLETED).toList();
            List<LocalDate> dates = done.stream().map(AssessmentBatch::getAssessedOn)
                    .filter(Objects::nonNull).sorted().toList();
            List<NormCount> graded = x.getTestIds().stream().map(norms::get).filter(Objects::nonNull).toList();
            return new ReportBlock(x.getId(), x.getName(), x.getStartDate(), x.getEndDate(), x.getFrequency(),
                    x.getTestIds().stream().map(testNames::get).filter(Objects::nonNull)
                            .sorted(String.CASE_INSENSITIVE_ORDER).toList(),
                    dates.isEmpty() ? null : dates.get(0), dates.isEmpty() ? null : dates.get(dates.size() - 1),
                    counts.players(rows).all(), counts.players(done).assessed(), x.getStaffUserIds().size(),
                    rows.size(), done.size(), x.isShowOnHome(),
                    a.can(AppModule.ASSESSMENT, AccessLevel.MANAGE)
                            && AssessmentService.mayChange(a, x, everyByAssessment.getOrDefault(x.getId(), List.of())),
                    graded.stream().mapToLong(NormCount::gradable).sum(),
                    graded.stream().mapToLong(NormCount::withNorms).sum());
        }).toList();
    }
}
