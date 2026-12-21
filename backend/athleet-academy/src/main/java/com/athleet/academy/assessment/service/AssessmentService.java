package com.athleet.academy.assessment.service;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.academy.assessment.domain.Assessment;
import com.athleet.academy.assessment.domain.AssessmentBatch;
import com.athleet.academy.assessment.domain.AssessmentTest;
import com.athleet.academy.assessment.domain.ScoringStatus;
import com.athleet.academy.assessment.domain.TestStatus;
import com.athleet.academy.assessment.dto.ScoringDtos.AssessmentDetail;
import com.athleet.academy.assessment.dto.ScoringDtos.AssessmentRequest;
import com.athleet.academy.assessment.dto.ScoringDtos.AssessmentSummary;
import com.athleet.academy.assessment.dto.ScoringDtos.BatchOption;
import com.athleet.academy.assessment.dto.ScoringDtos.BatchProgress;
import com.athleet.academy.assessment.dto.ScoringDtos.ClassOption;
import com.athleet.academy.assessment.dto.ScoringDtos.Progress;
import com.athleet.academy.assessment.dto.ScoringDtos.Ref;
import com.athleet.academy.assessment.dto.ScoringDtos.SetupOptions;
import com.athleet.academy.assessment.dto.ScoringDtos.TestOption;
import com.athleet.academy.assessment.repository.AssessmentBatchRepository;
import com.athleet.academy.assessment.repository.AssessmentParameterRepository;
import com.athleet.academy.assessment.repository.AssessmentRepository;
import com.athleet.academy.assessment.repository.AssessmentScoreRepository;
import com.athleet.academy.assessment.repository.AssessmentTestRepository;
import com.athleet.academy.center.domain.ActiveStatus;
import com.athleet.academy.center.domain.Batch;
import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.BatchRepository;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Text;
import com.athleet.academy.expense.service.ExpenseService;
import com.athleet.academy.student.repository.StudentRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.domain.AppUser;
import com.athleet.core.iam.repository.AppUserRepository;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Assessments: which tests run over which batches, and between which dates.
 * <ul>
 *   <li>Head office sees and changes every assessment.</li>
 *   <li>Class roles see assessments their class takes part in (their own batches only) and may create assessments for
 *       their own batches, which they can then change. Academy-wide ones are read only for them.</li>
 * </ul>
 */
@Service
public class AssessmentService {

    private static final long MAX_DAYS = 366;

    private final AccessService access;
    private final AssessmentRepository assessments;
    private final AssessmentBatchRepository assessmentBatches;
    private final AssessmentScoreRepository scores;
    private final AssessmentTestRepository tests;
    private final AssessmentParameterRepository parameters;
    private final BatchRepository batches;
    private final CenterRepository centers;
    private final StudentRepository students;
    private final ExpenseService staffDirectory;
    private final AppUserRepository users;
    private final AuditService audit;

    public AssessmentService(AccessService access, AssessmentRepository assessments,
                             AssessmentBatchRepository assessmentBatches, AssessmentScoreRepository scores,
                             AssessmentTestRepository tests, AssessmentParameterRepository parameters,
                             BatchRepository batches, CenterRepository centers, StudentRepository students,
                             ExpenseService staffDirectory, AppUserRepository users, AuditService audit) {
        this.access = access;
        this.assessments = assessments;
        this.assessmentBatches = assessmentBatches;
        this.scores = scores;
        this.tests = tests;
        this.parameters = parameters;
        this.batches = batches;
        this.centers = centers;
        this.students = students;
        this.staffDirectory = staffDirectory;
        this.users = users;
        this.audit = audit;
    }

    // ---------------------------------------------------------------- reads

    @Transactional(readOnly = true)
    public SetupOptions options(UUID orgId) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.MANAGE);
        List<AssessmentTest> active = tests.search(orgId, TestStatus.ACTIVE, null, PageRequest.of(0, Pages.MAX_SIZE)).getContent();
        Map<UUID, Long> counts = parameterCounts(active.stream().map(AssessmentTest::getId).toList());
        List<TestOption> testOptions = active.stream().filter(t -> counts.containsKey(t.getId()))
                .map(t -> new TestOption(t.getId(), t.getName(), counts.get(t.getId()))).toList();

        List<Center> classes = centers.findByOrganizationIdInOrderByNameAsc(List.of(orgId)).stream()
                .filter(c -> c.getStatus() == ActiveStatus.ACTIVE)
                .filter(c -> a.inScope(c.getId())).toList();
        List<Batch> inScope = classes.isEmpty() ? List.of()
                : batches.findByCenterIdInOrderByNameAsc(classes.stream().map(Center::getId).toList()).stream()
                .filter(b -> b.getStatus() == ActiveStatus.ACTIVE).toList();
        Map<UUID, Long> roster = inScope.isEmpty() ? Map.of()
                : students.activeCountByBatch(inScope.stream().map(Batch::getId).toList());
        List<ClassOption> classOptions = classes.stream()
                .map(c -> new ClassOption(c.getId(), c.getName(), inScope.stream()
                        .filter(b -> b.getCenterId().equals(c.getId()))
                        .map(b -> new BatchOption(b.getId(), b.getName(), roster.getOrDefault(b.getId(), 0L))).toList()))
                .filter(c -> !c.batches().isEmpty()).toList();

        List<Ref> staff = staffDirectory.staffOptionsWithAccess(a).stream().map(s -> new Ref(s.id(), s.name())).toList();
        return new SetupOptions(testOptions, classOptions, staff);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssessmentSummary> list(UUID orgId, UUID centerId, String search, Progress progress,
                                                int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.VIEW);
        CenterScope scope = a.scope(centerId);
        Page<Assessment> found = assessments.search(orgId, scope, Text.likePattern(search),
                progress == Progress.OPEN, progress == Progress.COMPLETED,
                Pages.of(page, size, null, Map.of(), Sort.unsorted()));
        if (found.isEmpty()) {
            return PageResponse.of(found, x -> null);
        }
        List<AssessmentBatch> every = assessmentBatches.findByAssessmentIdIn(found.stream().map(Assessment::getId).toList());
        Map<UUID, List<AssessmentBatch>> everyByAssessment = every.stream()
                .collect(Collectors.groupingBy(AssessmentBatch::getAssessmentId));
        List<AssessmentBatch> rows = every.stream().filter(r -> scope.contains(r.getCenterId())).toList();
        Counts counts = counts(orgId, rows);
        Map<UUID, String> testNames = tests.findAllById(found.stream().flatMap(x -> x.getTestIds().stream()).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(AssessmentTest::getId, AssessmentTest::getName));
        Map<UUID, List<AssessmentBatch>> byAssessment = rows.stream().collect(Collectors.groupingBy(AssessmentBatch::getAssessmentId));
        return PageResponse.of(found, x -> {
            List<AssessmentBatch> mine = byAssessment.getOrDefault(x.getId(), List.of());
            Players players = counts.players(mine);
            return new AssessmentSummary(x.getId(), x.getName(), x.getStartDate(), x.getEndDate(), x.getFrequency(),
                    x.getTestIds().stream().map(testNames::get).filter(Objects::nonNull).sorted(String.CASE_INSENSITIVE_ORDER).toList(),
                    mine.size(), (int) mine.stream().filter(r -> r.getStatus() == ScoringStatus.COMPLETED).count(),
                    players.all(), players.assessed(), mayChange(a, x, everyByAssessment.getOrDefault(x.getId(), List.of())));
        });
    }

    @Transactional(readOnly = true)
    public AssessmentDetail get(UUID orgId, UUID assessmentId) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.VIEW);
        return detail(a, load(a, assessmentId));
    }

    // ---------------------------------------------------------------- writes

    @Transactional
    public AssessmentDetail create(UUID orgId, AssessmentRequest r) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.MANAGE);
        // A class role's assessment belongs to its class; a cluster role with several classes owns it as its creator.
        Assessment assessment = new Assessment(orgId, a.fixedCenter(), a.userId());
        apply(a, assessment, r, List.of(), true);
        audit.record(orgId, a.userId(), "ASSESSMENT", assessment.getId(), "CREATE",
                "tests=" + r.testIds().size() + " batches=" + r.batchIds().size());
        return detail(a, assessment);
    }

    @Transactional
    public AssessmentDetail update(UUID orgId, UUID assessmentId, AssessmentRequest r) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.MANAGE);
        Assessment assessment = load(a, assessmentId);
        List<AssessmentBatch> current = assessmentBatches.findByAssessmentId(assessmentId);
        requireChange(a, assessment, current);
        apply(a, assessment, r, current, false);
        audit.record(orgId, a.userId(), "ASSESSMENT", assessmentId, "UPDATE",
                "tests=" + r.testIds().size() + " batches=" + r.batchIds().size());
        return detail(a, assessment);
    }

    @Transactional
    public void delete(UUID orgId, UUID assessmentId) {
        OrgAccess a = access.require(orgId, AppModule.ASSESSMENT, AccessLevel.MANAGE);
        Assessment assessment = load(a, assessmentId);
        requireChange(a, assessment, assessmentBatches.findByAssessmentId(assessmentId));
        if (scores.existsByAssessmentId(assessmentId)) {
            throw new BusinessRuleException("IN_USE", "Scores have been entered, so this assessment cannot be deleted.");
        }
        assessments.delete(assessment);
        audit.record(orgId, a.userId(), "ASSESSMENT", assessmentId, "DELETE", null);
    }

    // ---------------------------------------------------------------- shared with score entry

    /** The assessment if the caller may see it; a class role sees only those one of its classes takes part in. */
    Assessment load(OrgAccess a, UUID assessmentId) {
        Assessment assessment = assessments.findByIdAndOrganizationId(assessmentId, a.organizationId())
                .orElseThrow(AssessmentService::missing);
        if (!a.allCenters() && assessmentBatches.findByAssessmentId(assessmentId).stream()
                .noneMatch(r -> a.inScope(r.getCenterId()))) {
            throw missing();
        }
        return assessment;
    }

    // ---------------------------------------------------------------- internals

    private static NotFoundException missing() {
        return new NotFoundException("Assessment not found.");
    }

    static boolean mayChange(OrgAccess a, Assessment x, List<AssessmentBatch> rows) {
        if (!a.can(AppModule.ASSESSMENT, AccessLevel.MANAGE)) {
            return false;
        }
        if (a.allCenters()) {
            return true;
        }
        boolean owner = x.getCenterId() != null ? a.inScope(x.getCenterId()) : a.userId().equals(x.getCreatedByUserId());
        return owner && rows.stream().allMatch(r -> a.inScope(r.getCenterId()));
    }

    private static void requireChange(OrgAccess a, Assessment x, List<AssessmentBatch> rows) {
        if (!mayChange(a, x, rows)) {
            throw new ForbiddenException("Only head office can change this assessment.");
        }
    }

    /** Validates everything first, then writes the assessment and brings its batch rows in line. */
    private void apply(OrgAccess a, Assessment assessment, AssessmentRequest r, List<AssessmentBatch> current,
                       boolean isNew) {
        UUID orgId = a.organizationId();
        if (r.endDate().isBefore(r.startDate()) || ChronoUnit.DAYS.between(r.startDate(), r.endDate()) > MAX_DAYS) {
            throw new BusinessRuleException("INVALID_RANGE", "The end date must be on or after the start date, within a year.");
        }
        checkTests(orgId, assessment, r.testIds(), isNew);

        Map<UUID, Batch> wanted = batches.findByIdIn(r.batchIds()).stream()
                .filter(b -> b.getOrganizationId().equals(orgId))
                .collect(Collectors.toMap(Batch::getId, Function.identity()));
        if (wanted.size() != r.batchIds().size()) {
            throw new NotFoundException("Batch not found.");
        }
        Set<UUID> have = current.stream().map(AssessmentBatch::getBatchId).collect(Collectors.toSet());
        for (Batch b : wanted.values()) {
            a.requireCenter(b.getCenterId());
            if (!have.contains(b.getId()) && b.getStatus() != ActiveStatus.ACTIVE) {
                throw new BusinessRuleException("BATCH_INACTIVE", "Only active batches can be added.");
            }
        }
        List<AssessmentBatch> removed = current.stream().filter(x -> !wanted.containsKey(x.getBatchId())).toList();
        for (AssessmentBatch x : removed) {
            if (scores.existsByAssessmentBatchId(x.getId())) {
                throw new BusinessRuleException("IN_USE", "A batch with scores cannot be removed from the assessment.");
            }
        }
        boolean dateOutside = current.stream().filter(x -> wanted.containsKey(x.getBatchId()))
                .map(AssessmentBatch::getAssessedOn).filter(Objects::nonNull)
                .anyMatch(d -> d.isBefore(r.startDate()) || d.isAfter(r.endDate()));
        if (dateOutside) {
            throw new BusinessRuleException("DATE_OUTSIDE", "A batch was assessed on a date outside this range.");
        }
        Set<UUID> staff = r.staffUserIds() == null ? Set.of() : r.staffUserIds();
        Set<UUID> allowed = Stream.concat(staffDirectory.staffOptionsWithAccess(a).stream().map(s -> s.id()),
                assessment.getStaffUserIds().stream()).collect(Collectors.toSet());
        if (!allowed.containsAll(staff)) {
            throw new NotFoundException("Staff member not found.");
        }

        assessment.update(Text.clean(r.name()), r.startDate(), r.endDate(), r.frequency(), r.testIds(), staff);
        assessments.saveAndFlush(assessment);
        assessmentBatches.deleteAll(removed);
        assessmentBatches.saveAll(wanted.values().stream().filter(b -> !have.contains(b.getId()))
                .map(b -> new AssessmentBatch(orgId, assessment.getId(), b.getId(), b.getCenterId())).toList());
        assessmentBatches.flush();
    }

    /** Added tests must be active and measure something; a test already scored cannot be taken out. */
    private void checkTests(UUID orgId, Assessment assessment, Set<UUID> wanted, boolean isNew) {
        for (UUID testId : wanted) {
            AssessmentTest t = tests.findByIdAndOrganizationId(testId, orgId)
                    .orElseThrow(() -> new NotFoundException("Test not found."));
            if (!assessment.getTestIds().contains(testId)) {
                if (t.getStatus() != TestStatus.ACTIVE) {
                    throw new BusinessRuleException("TEST_INACTIVE", "Only active tests can be added.");
                }
                if (parameters.countByTestId(testId) == 0) {
                    throw new BusinessRuleException("TEST_EMPTY", "A test without parameters cannot be assessed.");
                }
            }
        }
        if (!isNew) {
            for (UUID testId : assessment.getTestIds()) {
                if (!wanted.contains(testId) && scores.existsForTest(assessment.getId(), testId)) {
                    throw new BusinessRuleException("IN_USE", "A test with scores cannot be removed from the assessment.");
                }
            }
        }
    }

    private AssessmentDetail detail(OrgAccess a, Assessment x) {
        List<AssessmentBatch> every = assessmentBatches.findByAssessmentId(x.getId());
        List<AssessmentBatch> mine = every.stream()
                .filter(r -> a.inScope(r.getCenterId())).toList();
        Counts counts = counts(a.organizationId(), mine);
        Map<UUID, String> batchNames = batches.findByIdIn(mine.stream().map(AssessmentBatch::getBatchId).toList()).stream()
                .collect(Collectors.toMap(Batch::getId, Batch::getName));
        Map<UUID, String> centerNames = centers.findByIdIn(mine.stream().map(AssessmentBatch::getCenterId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Center::getId, Center::getName));
        List<BatchProgress> progress = mine.stream()
                .map(r -> new BatchProgress(r.getBatchId(), batchNames.get(r.getBatchId()), r.getCenterId(),
                        centerNames.get(r.getCenterId()), r.getStatus(), r.getSavedAt() != null, r.getAssessedOn(),
                        counts.members(r).size(), counts.assessed(r).size()))
                .sorted(Comparator.comparing(BatchProgress::centerName, String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(BatchProgress::batchName, String.CASE_INSENSITIVE_ORDER))
                .toList();
        List<Ref> testRefs = tests.findAllById(x.getTestIds()).stream()
                .map(t -> new Ref(t.getId(), t.getName()))
                .sorted(Comparator.comparing(Ref::name, String.CASE_INSENSITIVE_ORDER)).toList();
        List<Ref> staff = x.getStaffUserIds().isEmpty() ? List.of() : users.findAllById(x.getStaffUserIds()).stream()
                .map(u -> new Ref(u.getId(), fullName(u)))
                .sorted(Comparator.comparing(Ref::name, String.CASE_INSENSITIVE_ORDER)).toList();
        Players players = counts.players(mine);
        return new AssessmentDetail(x.getId(), x.getName(), x.getStartDate(), x.getEndDate(), x.getFrequency(),
                testRefs, progress, staff, players.all(), players.assessed(), mayChange(a, x, every),
                scores.existsByAssessmentId(x.getId()));
    }

    private static String fullName(AppUser u) {
        return u.getLastName() == null ? u.getFirstName() : u.getFirstName() + " " + u.getLastName();
    }

    private Map<UUID, Long> parameterCounts(Collection<UUID> testIds) {
        if (testIds.isEmpty()) {
            return Map.of();
        }
        return parameters.countByTestIds(testIds).stream()
                .collect(Collectors.toMap(row -> (UUID) row[0], row -> (Long) row[1]));
    }

    record Players(int all, int assessed) {
    }

    /**
     * Who belongs to, and who has been scored in, each batch row. A student who left a batch after being scored still
     * counts as one of its students.
     */
    record Counts(Map<UUID, Set<UUID>> roster, Map<UUID, Set<UUID>> scored) {
        Set<UUID> assessed(AssessmentBatch r) {
            return scored.getOrDefault(r.getId(), Set.of());
        }

        Set<UUID> members(AssessmentBatch r) {
            Set<UUID> all = new HashSet<>(roster.getOrDefault(r.getBatchId(), Set.of()));
            all.addAll(assessed(r));
            return all;
        }

        /** Each player once across these batches. */
        Players players(List<AssessmentBatch> rows) {
            Set<UUID> all = new HashSet<>();
            Set<UUID> assessed = new HashSet<>();
            rows.forEach(r -> {
                all.addAll(members(r));
                assessed.addAll(assessed(r));
            });
            return new Players(all.size(), assessed.size());
        }
    }

    Counts counts(UUID orgId, List<AssessmentBatch> rows) {
        Map<UUID, Set<UUID>> roster = new HashMap<>();
        Map<UUID, Set<UUID>> scored = new HashMap<>();
        if (rows.isEmpty()) {
            return new Counts(roster, scored);
        }
        for (Object[] row : students.activeMemberRows(orgId, rows.stream().map(AssessmentBatch::getBatchId).collect(Collectors.toSet()))) {
            roster.computeIfAbsent((UUID) row[0], k -> new HashSet<>()).add((UUID) row[1]);
        }
        Set<UUID> wanted = rows.stream().map(AssessmentBatch::getId).collect(Collectors.toSet());
        List<UUID> assessmentIds = new ArrayList<>(rows.stream().map(AssessmentBatch::getAssessmentId).collect(Collectors.toSet()));
        for (Object[] row : scores.assessedStudents(assessmentIds)) {
            if (wanted.contains((UUID) row[1])) {
                scored.computeIfAbsent((UUID) row[1], k -> new HashSet<>()).add((UUID) row[2]);
            }
        }
        return new Counts(roster, scored);
    }
}
